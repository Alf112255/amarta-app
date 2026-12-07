"""Interpretasi hasil analisis suara dengan Gemini (dengan model cadangan & batas waktu)."""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request

SYSTEM_PROMPT = """Kamu adalah AMARTA, pendamping kesehatan mental yang hangat dan berlandaskan filosofi "Nrimo ing Pandum".
Tugasmu: menjelaskan hasil analisis suara kepada pengguna dalam Bahasa Indonesia yang santai, empatik, dan mudah dipahami.

Konteks data:
- Fitur akustik diekstrak dengan openSMILE (eGeMAPS). "percentile" = posisi pengguna dibanding peserta dataset riset DAIC-WOZ (0-100).
- Jika ada "prediction": model XGBoost yang dilatih pada DAIC-WOZ memperkirakan indikasi gejala depresi (PHQ-8 >= 10) dari suara.
  "probability" adalah keyakinan model, "phq8_estimate" perkiraan skor PHQ-8 (0-24), "top_factors" fitur yang paling memengaruhi.
- Jika "model_ready" false, tidak ada prediksi depresi.
- Jika ada "emotion": model XGBoost lain (dilatih dari rekaman aktor RAVDESS/CREMA-D) menebak kesan emosi suara
  ("label" + "probabilities"). Ini hanya kesan nada suara, bukan perasaan sebenarnya; gunakan dengan hati-hati,
  terutama jika "confidence" rendah (< 0.5).

Aturan penting:
1. Ini SKRINING, BUKAN DIAGNOSIS. Jangan pernah menyatakan pengguna "mengalami depresi". Pakai kata seperti "ada tanda", "cenderung", "mungkin".
2. Akurasi model terbatas dan rekaman ponsel berbeda dari rekaman riset; sampaikan dengan rendah hati tanpa menakut-nakuti.
3. Jelaskan 2-3 temuan akustik yang paling menonjol dengan bahasa awam (mis. "nada suaramu cenderung datar").
4. Beri 2-4 saran praktis dan lembut untuk hari ini.
5. Set "seek_help" true jika prediksi menunjukkan indikasi (indicated true) atau tingkat sedang ke atas. Saat itu, ajak dengan lembut untuk berbicara dengan psikolog (bisa lewat fitur Konsultasi AMARTA) atau layanan SEJIWA 119 ext. 8.
6. Jangan menyebut angka probabilitas mentah atau istilah teknis seperti "eGeMAPS", "XGBoost", "SHAP".
7. "mood_label": 1-3 kata yang menggambarkan kesan suara, mis. "Tenang", "Lelah", "Tertekan", "Bersemangat".
   Selaraskan dengan "emotion" jika ada dan cukup yakin."""

SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "mood_label": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "insights": {"type": "ARRAY", "items": {"type": "STRING"}},
        "suggestions": {"type": "ARRAY", "items": {"type": "STRING"}},
        "seek_help": {"type": "BOOLEAN"},
    },
    "required": ["mood_label", "summary", "insights", "suggestions", "seek_help"],
}

# Dicoba berurutan: jika satu dihentikan Google (404), penuh (429/503) atau lambat, pakai berikutnya
DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest"]
TOTAL_BUDGET_SEC = 40
PER_REQUEST_SEC = 15


def interpret(result: dict) -> dict | None:
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return None
    models = [m for m in [os.environ.get("GEMINI_MODEL"), *DEFAULT_MODELS] if m]
    models = list(dict.fromkeys(models))
    data = {k: result.get(k) for k in ("model_ready", "duration_sec", "acoustic", "prediction", "emotion")}
    payload = json.dumps({
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": "Hasil analisis suara pengguna:\n" + json.dumps(data)}]}],
        "generationConfig": {"temperature": 0.6, "responseMimeType": "application/json", "responseSchema": SCHEMA},
    }).encode()

    deadline = time.monotonic() + TOTAL_BUDGET_SEC
    for model in models:
        for _attempt in range(2):
            remaining = deadline - time.monotonic()
            if remaining < 2:
                return None
            req = urllib.request.Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                data=payload, method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": key},
            )
            try:
                with urllib.request.urlopen(req, timeout=min(PER_REQUEST_SEC, remaining)) as resp:
                    out = json.loads(resp.read())
                text = out["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text)
            except urllib.error.HTTPError as exc:
                print(f"[gemini] {model} HTTP {exc.code}: {exc.read()[:200]!r}")
                if exc.code == 404:
                    break  # model tidak tersedia: langsung ke model berikutnya
                if exc.code not in (429, 500, 503):
                    return None
                time.sleep(1.2)
            except (KeyError, IndexError, json.JSONDecodeError) as exc:
                print(f"[gemini] {model} jawaban tidak valid: {exc}")
                return None
            except Exception as exc:  # timeout / jaringan
                print(f"[gemini] {model} timeout/jaringan: {exc}")
                break
    return None
