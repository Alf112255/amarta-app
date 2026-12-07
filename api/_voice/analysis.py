"""
Inti analisis suara untuk fungsi Vercel /api/voice:
WAV -> openSMILE (eGeMAPS) -> XGBoost (emosi & depresi, jika modelnya ada) -> hasil + pembanding.

Catatan: label & kategori fitur di sini harus sama dengan ml/features.py (dipakai saat pelatihan).
"""
from __future__ import annotations

import io
import json
import math
import os
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np
import xgboost as xgb

from . import smile

SAMPLE_RATE = 16_000
MIN_SECONDS, MAX_SECONDS = 5.0, 120.0
QUANTILES = list(range(0, 101, 5))
MODEL_DIR = Path(os.environ.get("MODEL_DIR", "/tmp/amarta-models"))
MODEL_FILES = ["model_clf.json", "model_reg.json", "meta.json", "emotion_clf.json", "emotion_meta.json"]

KEY_FEATURES: dict[str, dict[str, str]] = {
    "F0semitoneFrom27.5Hz_sma3nz_amean": {"label": "Nada suara rata-rata", "unit": "Hz"},
    "F0semitoneFrom27.5Hz_sma3nz_stddevNorm": {"label": "Variasi nada (ekspresif vs monoton)", "unit": ""},
    "loudness_sma3_amean": {"label": "Kekuatan suara", "unit": ""},
    "loudness_sma3_stddevNorm": {"label": "Variasi kekuatan suara", "unit": ""},
    "jitterLocal_sma3nz_amean": {"label": "Jitter (getaran nada)", "unit": "%"},
    "shimmerLocaldB_sma3nz_amean": {"label": "Shimmer (getaran volume)", "unit": "dB"},
    "HNRdBACF_sma3nz_amean": {"label": "Kejernihan suara (HNR)", "unit": "dB"},
    "VoicedSegmentsPerSec": {"label": "Laju bicara", "unit": "segmen/detik"},
    "MeanUnvoicedSegmentLength": {"label": "Rata-rata jeda", "unit": "detik"},
}


class UserError(Exception):
    """Kesalahan yang pesannya aman & berguna untuk ditampilkan ke pengguna."""

    def __init__(self, message: str, status: int = 422):
        super().__init__(message)
        self.status = status


# ------------------------------------------------------------------ label fitur
def feature_label(name: str) -> str:
    if name in KEY_FEATURES:
        return KEY_FEATURES[name]["label"]
    stat = ""
    if "stddevNorm" in name or "stddev" in name:
        stat = " (variasi)"
    elif "percentile20" in name:
        stat = " (bagian rendah)"
    elif "percentile80" in name:
        stat = " (bagian tinggi)"
    elif "pctlrange" in name:
        stat = " (rentang)"
    elif "RisingSlope" in name:
        stat = " (kecepatan naik)"
    elif "FallingSlope" in name:
        stat = " (kecepatan turun)"
    prefixes = [
        ("F0semitone", "Nada suara"), ("loudnessPeaks", "Ritme penekanan suara"), ("loudness", "Kekuatan suara"),
        ("spectralFlux", "Dinamika perubahan suara"), ("alphaRatio", "Keseimbangan nada tinggi-rendah"),
        ("hammarbergIndex", "Keseimbangan nada tinggi-rendah"), ("slope", "Keseimbangan nada tinggi-rendah"),
        ("logRelF0", "Kualitas napas suara"), ("jitter", "Jitter (getaran nada)"),
        ("shimmer", "Shimmer (getaran volume)"), ("HNR", "Kejernihan suara (HNR)"),
        ("equivalentSoundLevel", "Tingkat volume keseluruhan"),
    ]
    if name.startswith("mfcc"):
        idx = "".join(ch for ch in name.split("_")[0] if ch.isdigit())
        return f"Warna suara (MFCC {idx})" + stat
    if name.startswith(("F1", "F2", "F3")):
        return f"Resonansi mulut/tenggorokan ({name[:2]})" + stat
    if "VoicedSegment" in name:
        return "Pola segmen bersuara" + stat
    if "Unvoiced" in name:
        return "Pola jeda" + stat
    for prefix, label in prefixes:
        if name.startswith(prefix):
            return label if prefix in ("loudnessPeaks", "equivalentSoundLevel") else label + stat
    return name


def display_value(name: str, value: float) -> float:
    if name == "F0semitoneFrom27.5Hz_sma3nz_amean":
        return round(27.5 * 2 ** (value / 12), 1) if value > 0 else 0.0
    if name == "jitterLocal_sma3nz_amean":
        return round(value * 100, 2)
    return round(float(value), 3)


def severity(score: float) -> dict:
    """Kategori keparahan PHQ-8 (Kroenke dkk., 2009)."""
    for limit, level, label in [
        (5, "minimal", "Minimal"), (10, "ringan", "Ringan"), (15, "sedang", "Sedang"),
        (20, "cukup_berat", "Cukup berat"), (25, "berat", "Berat"),
    ]:
        if score < limit:
            return {"level": level, "label": label}
    return {"level": "berat", "label": "Berat"}


# ------------------------------------------------------------------ model
def _download_models() -> None:
    """Unduh model dari repo model PRIVAT Hugging Face (HF_MODEL_REPO + HF_TOKEN) ke /tmp."""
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
            with urllib.request.urlopen(req, timeout=60) as resp:
                tmp = dest.with_suffix(dest.suffix + ".part")
                tmp.write_bytes(resp.read())
                tmp.replace(dest)
        except urllib.error.HTTPError as exc:
            if exc.code != 404:  # 404 = model itu belum dilatih, wajar
                print(f"[model] gagal mengunduh {name}: HTTP {exc.code}")
        except Exception as exc:
            print(f"[model] gagal mengunduh {name}: {exc}")


def _load_booster(*names: str):
    paths = [MODEL_DIR / n for n in names]
    if not all(p.exists() for p in paths):
        return None
    try:
        meta = json.loads(paths[0].read_text())
        boosters = []
        for p in paths[1:]:
            b = xgb.Booster()
            b.load_model(p)
            boosters.append(b)
        return meta, boosters
    except Exception as exc:
        print(f"[model] gagal memuat {names}: {exc}")
        return None


_models: dict | None = None


def models() -> dict:
    """Muat model sekali per instance (cold start), lalu dipakai ulang."""
    global _models
    if _models is None:
        _download_models()
        _models = {
            "depression": _load_booster("meta.json", "model_clf.json", "model_reg.json"),
            "emotion": _load_booster("emotion_meta.json", "emotion_clf.json"),
        }
    return _models


# ------------------------------------------------------------------ audio
def read_wav(raw: bytes) -> np.ndarray:
    try:
        with wave.open(io.BytesIO(raw)) as w:
            sr, ch, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
            frames = w.readframes(w.getnframes())
    except Exception as exc:
        raise UserError("File audio tidak bisa dibaca. Kirim dalam format WAV.", 400) from exc
    if width != 2:
        raise UserError("Format WAV harus PCM 16-bit.", 400)
    signal = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768
    if ch > 1:
        signal = signal.reshape(-1, ch).mean(axis=1)
    if sr != SAMPLE_RATE:
        n = int(len(signal) * SAMPLE_RATE / sr)
        signal = np.interp(np.linspace(0, len(signal), n, endpoint=False), np.arange(len(signal)), signal)
    return signal.astype(np.float32)


def _percentile_of(value: float, quantiles: list[float]) -> int:
    return int(round(float(np.interp(value, quantiles, QUANTILES))))


# ------------------------------------------------------------------ analisis
def analyze(raw_wav: bytes) -> dict:
    signal = read_wav(raw_wav)
    duration = len(signal) / SAMPLE_RATE
    if duration < MIN_SECONDS:
        raise UserError(f"Rekaman terlalu pendek ({duration:.1f} detik). Minimal {MIN_SECONDS:.0f} detik.")
    signal = signal[: int(MAX_SECONDS * SAMPLE_RATE)]

    names = smile.feature_names()
    values = smile.extract(signal, SAMPLE_RATE)
    feats = dict(zip(names, values.tolist()))
    f0, voiced = feats.get("F0semitoneFrom27.5Hz_sma3nz_amean", 0.0), feats.get("VoicedSegmentsPerSec", 0.0)
    if not (f0 > 0 and voiced > 0.2) or math.isnan(f0):
        raise UserError(
            "Suara bicara tidak terdeteksi. Coba rekam di tempat yang lebih tenang dan bicara lebih dekat ke mikrofon."
        )

    m = models()
    dep, emo = m["depression"], m["emotion"]
    reference = dep[0].get("reference", {}) if dep else {}

    acoustic = []
    for name, info in KEY_FEATURES.items():
        value = float(feats[name])
        item = {"id": name, "label": info["label"], "unit": info["unit"], "value": display_value(name, value)}
        if name in reference:
            ref = reference[name]
            item["percentile"] = _percentile_of(value, ref["quantiles"])
            item["median_not_depressed"] = display_value(name, ref["median_not_depressed"])
            item["median_depressed"] = display_value(name, ref["median_depressed"])
        acoustic.append(item)

    result: dict = {"model_ready": dep is not None, "duration_sec": round(duration, 1), "acoustic": acoustic}
    dm = xgb.DMatrix(values.reshape(1, -1), feature_names=names)

    if emo is not None:
        meta, (clf,) = emo
        probs = clf.predict(dm)[0]
        order = np.argsort(-probs)
        result["emotion"] = {
            "label": meta["emotions"][int(order[0])],
            "confidence": round(float(probs[order[0]]), 3),
            "probabilities": {meta["emotions"][int(i)]: round(float(probs[i]), 3) for i in order},
            "datasets": meta.get("datasets", []),
            "accuracy": meta.get("metrics", {}).get("accuracy"),
        }

    if dep is not None:
        meta, (clf, reg) = dep
        proba = float(clf.predict(dm)[0])
        score = float(np.clip(reg.predict(dm)[0], 0, 24))
        contribs = clf.predict(dm, pred_contribs=True)[0][:-1]  # nilai SHAP per fitur
        top = np.argsort(-np.abs(contribs))[:5]
        result["prediction"] = {
            "probability": round(proba, 3),
            "threshold": meta["threshold"],
            "indicated": proba >= meta["threshold"],
            "phq8_estimate": round(score, 1),
            "severity": severity(score),
            "top_factors": [
                {
                    "id": names[i],
                    "label": feature_label(names[i]),
                    "direction": "menaikkan" if contribs[i] > 0 else "menurunkan",
                    "impact": round(float(abs(contribs[i])), 3),
                }
                for i in top
            ],
        }
        result["model"] = {"dataset": meta["dataset"], "metrics": meta.get("metrics", {})}

    return result
