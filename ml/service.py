"""
Layanan analisis suara AMARTA (FastAPI).

POST /analyze   body: file WAV (multipart, field "file"), 16 kHz mono disarankan
                header: X-API-Key: <ML_API_KEY>
GET  /health    status layanan & apakah model sudah dimuat

Alur: WAV -> openSMILE (eGeMAPS) -> XGBoost -> hasil + pembanding DAIC-WOZ.
Dua model opsional (masing-masing aktif jika file-nya ada di MODEL_DIR):
  - model_clf.json + model_reg.json + meta.json        indikasi depresi (DAIC-WOZ)
  - emotion_clf.json + emotion_meta.json               kesan emosi (RAVDESS / CREMA-D)
Interpretasi bahasa alami (Gemini) dilakukan di Supabase Edge Function.
"""
from __future__ import annotations

import io
import json
import os
import secrets
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
import soundfile as sf
import xgboost as xgb
from fastapi import FastAPI, File, Header, HTTPException, UploadFile

from features import (
    FEATURE_NAMES, KEY_FEATURES, SAMPLE_RATE, display_value, extract_signal, feature_label, has_speech,
)

MODEL_DIR = Path(os.environ.get("MODEL_DIR", Path(__file__).parent / "model"))
API_KEY = os.environ.get("ML_API_KEY", "")
MIN_SECONDS, MAX_SECONDS = 5.0, 120.0
QUANTILES = list(range(0, 101, 5))

app = FastAPI(title="AMARTA Voice ML", version="1.0.0")

MODEL_FILES = ["model_clf.json", "model_reg.json", "meta.json", "emotion_clf.json", "emotion_meta.json"]


def _download_models() -> None:
    """
    Unduh file model dari repo model PRIVAT Hugging Face saat server menyala.
    Aktif jika HF_MODEL_REPO (mis. "username/amarta-voice-models") dan HF_TOKEN diisi.
    File yang tidak ada di repo (mis. model DAIC-WOZ belum dilatih) dilewati.
    """
    repo, token = os.environ.get("HF_MODEL_REPO"), os.environ.get("HF_TOKEN")
    if not repo or not token:
        return
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    for name in MODEL_FILES:
        dest = MODEL_DIR / name
        if dest.exists():
            continue
        req = urllib.request.Request(
            f"https://huggingface.co/{repo}/resolve/main/{name}", headers={"Authorization": f"Bearer {token}"}
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                tmp = dest.with_suffix(dest.suffix + ".part")
                tmp.write_bytes(resp.read())
                tmp.replace(dest)  # tulis ke file sementara dulu agar tidak ada file setengah jadi
            print(f"[model] diunduh: {name}")
        except urllib.error.HTTPError as exc:
            if exc.code != 404:
                print(f"[model] gagal mengunduh {name}: HTTP {exc.code}")
        except Exception as exc:  # jaringan
            print(f"[model] gagal mengunduh {name}: {exc}")


_download_models()


def _load():
    """Model depresi (DAIC-WOZ). Dilewati jika filenya tidak lengkap atau rusak."""
    paths = [MODEL_DIR / n for n in ("meta.json", "model_clf.json", "model_reg.json")]
    if not all(p.exists() for p in paths):
        return None, None, None
    try:
        meta = json.loads(paths[0].read_text())
        clf, reg = xgb.Booster(), xgb.Booster()
        clf.load_model(paths[1])
        reg.load_model(paths[2])
        return meta, clf, reg
    except Exception as exc:
        print(f"[model] model depresi gagal dimuat: {exc}")
        return None, None, None


META, CLF, REG = _load()


def _load_emotion():
    """Model emosi (RAVDESS / CREMA-D). Dilewati jika filenya tidak lengkap atau rusak."""
    meta_path, clf_path = MODEL_DIR / "emotion_meta.json", MODEL_DIR / "emotion_clf.json"
    if not (meta_path.exists() and clf_path.exists()):
        return None, None
    try:
        meta = json.loads(meta_path.read_text())
        clf = xgb.Booster()
        clf.load_model(clf_path)
        return meta, clf
    except Exception as exc:
        print(f"[model] model emosi gagal dimuat: {exc}")
        return None, None


EMO_META, EMO_CLF = _load_emotion()


def severity(score: float) -> dict:
    """Kategori keparahan PHQ-8 (Kroenke dkk., 2009)."""
    for limit, level, label in [
        (5, "minimal", "Minimal"), (10, "ringan", "Ringan"), (15, "sedang", "Sedang"),
        (20, "cukup_berat", "Cukup berat"), (25, "berat", "Berat"),
    ]:
        if score < limit:
            return {"level": level, "label": label}
    return {"level": "berat", "label": "Berat"}


def percentile_of(value: float, quantiles: list[float]) -> int:
    """Posisi nilai pengguna di antara peserta DAIC-WOZ (0-100)."""
    return int(round(float(np.interp(value, quantiles, QUANTILES))))


def read_wav(raw: bytes) -> np.ndarray:
    try:
        signal, sr = sf.read(io.BytesIO(raw), dtype="float32", always_2d=False)
    except Exception as exc:
        raise HTTPException(400, "File audio tidak bisa dibaca. Kirim dalam format WAV.") from exc
    if signal.ndim > 1:
        signal = signal.mean(axis=1)
    if sr != SAMPLE_RATE:
        # Resample sederhana (interpolasi linear); aplikasi sudah mengirim 16 kHz
        n = int(len(signal) * SAMPLE_RATE / sr)
        signal = np.interp(np.linspace(0, len(signal), n, endpoint=False), np.arange(len(signal)), signal).astype(np.float32)
    return signal


@app.get("/health")
def health():
    return {
        "ok": True,
        "model_ready": META is not None,
        "emotion_model_ready": EMO_META is not None,
        "trained_at": META and META.get("trained_at"),
    }


@app.post("/analyze")
async def analyze(file: UploadFile = File(...), x_api_key: str = Header(default="")):
    if API_KEY and not secrets.compare_digest(x_api_key, API_KEY):
        raise HTTPException(401, "API key tidak valid")

    signal = read_wav(await file.read())
    duration = len(signal) / SAMPLE_RATE
    if duration < MIN_SECONDS:
        raise HTTPException(422, f"Rekaman terlalu pendek ({duration:.1f} detik). Minimal {MIN_SECONDS:.0f} detik.")
    signal = signal[: int(MAX_SECONDS * SAMPLE_RATE)]

    feats = extract_signal(signal, SAMPLE_RATE).reindex(FEATURE_NAMES)
    if not has_speech(feats):
        raise HTTPException(422, "Suara bicara tidak terdeteksi. Coba rekam di tempat yang lebih tenang dan bicara lebih dekat ke mikrofon.")

    reference = (META or {}).get("reference", {})
    acoustic = []
    for name, info in KEY_FEATURES.items():
        value = float(feats[name])
        item = {"id": name, "label": info["label"], "unit": info["unit"], "value": display_value(name, value)}
        if name in reference:
            ref = reference[name]
            item["percentile"] = percentile_of(value, ref["quantiles"])
            item["median_not_depressed"] = display_value(name, ref["median_not_depressed"])
            item["median_depressed"] = display_value(name, ref["median_depressed"])
        acoustic.append(item)

    result = {
        "model_ready": META is not None,
        "duration_sec": round(duration, 1),
        "acoustic": acoustic,
    }
    dm = xgb.DMatrix(pd.DataFrame([feats.values], columns=FEATURE_NAMES))

    if EMO_META is not None:
        probs = EMO_CLF.predict(dm)[0]
        order = np.argsort(-probs)
        result["emotion"] = {
            "label": EMO_META["emotions"][int(order[0])],
            "confidence": round(float(probs[order[0]]), 3),
            "probabilities": {EMO_META["emotions"][int(i)]: round(float(probs[i]), 3) for i in order},
            "datasets": EMO_META.get("datasets", []),
            "accuracy": EMO_META.get("metrics", {}).get("accuracy"),
        }

    if META is not None:
        proba = float(CLF.predict(dm)[0])
        score = float(np.clip(REG.predict(dm)[0], 0, 24))
        # Kontribusi tiap fitur terhadap prediksi (nilai SHAP dari XGBoost)
        contribs = CLF.predict(dm, pred_contribs=True)[0][:-1]
        top = np.argsort(-np.abs(contribs))[:5]
        result["prediction"] = {
            "probability": round(proba, 3),
            "threshold": META["threshold"],
            "indicated": proba >= META["threshold"],
            "phq8_estimate": round(score, 1),
            "severity": severity(score),
            "top_factors": [
                {
                    "id": FEATURE_NAMES[i],
                    "label": feature_label(FEATURE_NAMES[i]),
                    "direction": "menaikkan" if contribs[i] > 0 else "menurunkan",
                    "impact": round(float(abs(contribs[i])), 3),
                }
                for i in top
            ],
        }
        result["model"] = {
            "dataset": META["dataset"],
            "feature_set": META["feature_set"],
            "metrics": META.get("metrics", {}),
            "trained_at": META.get("trained_at"),
        }

    return result
