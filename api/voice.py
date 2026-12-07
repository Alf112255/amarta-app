"""
Fungsi Vercel: analisis suara AMARTA.

POST /api/voice   body: WAV 16 kHz mono 16-bit (Content-Type: audio/wav)
                  header: Authorization: Bearer <access token Supabase pengguna>
GET  /api/voice   status model (tanpa data pengguna)

Environment variables (Vercel -> Project Settings -> Environment Variables):
  HF_MODEL_REPO   repo model privat Hugging Face, mis. "ali234578/amarta-voice-models"
  HF_TOKEN        token Hugging Face (cukup Read) untuk mengunduh model dari repo privat itu
  GEMINI_API_KEY  API key Google AI Studio khusus analisis suara
  GEMINI_MODEL    opsional, model Gemini yang dicoba pertama
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from _voice import analysis, gemini  # noqa: E402

MAX_BODY = 4 * 1024 * 1024  # batas request Vercel ±4,5 MB (±2 menit WAV 16 kHz)


def _supabase_config() -> tuple[str | None, str | None]:
    url = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL")
    key = os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("VITE_SUPABASE_PUBLISHABLE_KEY")
    if url and key:
        return url, key
    # Cadangan: baca .env proyek (berisi URL & publishable key Supabase yang memang publik)
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if env_file.exists():
        values = {}
        for line in env_file.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                values[k.strip()] = v.strip().strip('"')
        url = url or values.get("VITE_SUPABASE_URL")
        key = key or values.get("VITE_SUPABASE_PUBLISHABLE_KEY")
    return url, key


def _is_signed_in(auth_header: str) -> bool:
    """Pastikan pemanggil adalah pengguna AMARTA yang sedang login (token Supabase valid)."""
    if not auth_header.lower().startswith("bearer "):
        return False
    url, key = _supabase_config()
    if not url or not key:
        print("[auth] konfigurasi Supabase tidak ditemukan")
        return False
    req = urllib.request.Request(
        f"{url.rstrip('/')}/auth/v1/user", headers={"apikey": key, "Authorization": auth_header}
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status == 200
    except urllib.error.HTTPError:
        return False
    except Exception as exc:
        print(f"[auth] gagal menghubungi Supabase: {exc}")
        return False


class handler(BaseHTTPRequestHandler):
    def _send(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        m = analysis.models()
        self._send(200, {
            "ok": True,
            "emotion_model_ready": m["emotion"] is not None,
            "depression_model_ready": m["depression"] is not None,
            "gemini_configured": bool(os.environ.get("GEMINI_API_KEY")),
        })

    def do_POST(self):
        if not _is_signed_in(self.headers.get("Authorization", "")):
            return self._send(401, {"error": "Silakan masuk (login) dulu untuk memakai analisis suara."})

        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return self._send(400, {"error": "Rekaman kosong."})
        if length > MAX_BODY:
            return self._send(413, {"error": "Rekaman terlalu besar. Maksimal sekitar 2 menit."})
        raw = self.rfile.read(length)

        try:
            result = analysis.analyze(raw)
        except analysis.UserError as exc:
            return self._send(exc.status, {"error": str(exc)})
        except Exception as exc:
            print(f"[voice] analisis gagal: {exc!r}")
            return self._send(500, {"error": "Analisis suara gagal diproses. Coba lagi sebentar lagi."})

        try:
            interpretation = gemini.interpret(result)
        except Exception as exc:  # Gemini gagal: hasil analisis suara tetap dikirim
            print(f"[voice] Gemini gagal: {exc!r}")
            interpretation = None

        self._send(200, {**result, "interpretation": interpretation})
