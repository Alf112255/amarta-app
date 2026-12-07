"""
Ekstraksi fitur suara dengan openSMILE (eGeMAPSv02, 88 fitur "functionals").

Fitur yang sama dipakai di dua tempat agar konsisten:
  1. Saat melatih model dari rekaman DAIC-WOZ (train.py)
  2. Saat menganalisis rekaman pengguna aplikasi (service.py)
"""
from __future__ import annotations

import math

import numpy as np
import opensmile
import pandas as pd

SAMPLE_RATE = 16_000
MIN_TURN_SEC = 1.0

_smile = opensmile.Smile(
    feature_set=opensmile.FeatureSet.eGeMAPSv02,
    feature_level=opensmile.FeatureLevel.Functionals,
)

FEATURE_NAMES: list[str] = list(_smile.feature_names)

# Fitur yang mudah dipahami dan ditampilkan ke pengguna.
# Sumber literatur: suara pada depresi cenderung lebih monoton (variasi nada rendah),
# lebih pelan, lebih lambat, jeda lebih panjang, dan kualitas suara lebih "berat/berdesah".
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


def feature_label(name: str) -> str:
    """Nama fitur eGeMAPS dalam bahasa yang mudah dipahami."""
    if name in KEY_FEATURES:
        return KEY_FEATURES[name]["label"]
    n = name
    stat = ""
    if "stddevNorm" in n or "stddev" in n:
        stat = " (variasi)"
    elif "percentile20" in n:
        stat = " (bagian rendah)"
    elif "percentile80" in n:
        stat = " (bagian tinggi)"
    elif "pctlrange" in n:
        stat = " (rentang)"
    elif "RisingSlope" in n:
        stat = " (kecepatan naik)"
    elif "FallingSlope" in n:
        stat = " (kecepatan turun)"
    if n.startswith("F0semitone"):
        return "Nada suara" + stat
    if n.startswith("loudness"):
        return "Kekuatan suara" + stat
    if n.startswith("mfcc"):
        idx = "".join(ch for ch in n.split("_")[0] if ch.isdigit())
        return f"Warna suara (MFCC {idx})" + stat
    if n.startswith(("F1", "F2", "F3")):
        return f"Resonansi mulut/tenggorokan ({n[:2]})" + stat
    if n.startswith("spectralFlux"):
        return "Dinamika perubahan suara" + stat
    if n.startswith(("alphaRatio", "hammarbergIndex", "slope")):
        return "Keseimbangan nada tinggi-rendah" + stat
    if n.startswith("logRelF0"):
        return "Kualitas napas suara" + stat
    if n.startswith("jitter"):
        return "Jitter (getaran nada)" + stat
    if n.startswith("shimmer"):
        return "Shimmer (getaran volume)" + stat
    if n.startswith("HNR"):
        return "Kejernihan suara (HNR)" + stat
    if "VoicedSegment" in n:
        return "Pola segmen bersuara" + stat
    if "Unvoiced" in n:
        return "Pola jeda" + stat
    if n.startswith("loudnessPeaks"):
        return "Ritme penekanan suara"
    if n.startswith("equivalentSoundLevel"):
        return "Tingkat volume keseluruhan"
    return n


def display_value(name: str, value: float) -> float:
    """Ubah nilai mentah ke satuan yang lebih mudah dibaca untuk ditampilkan."""
    if name == "F0semitoneFrom27.5Hz_sma3nz_amean":
        return round(27.5 * 2 ** (value / 12), 1) if value > 0 else 0.0
    if name == "jitterLocal_sma3nz_amean":
        return round(value * 100, 2)
    return round(float(value), 3)


def extract_signal(signal: np.ndarray, sr: int = SAMPLE_RATE) -> pd.Series:
    """88 fitur eGeMAPS untuk satu potongan audio mono."""
    df = _smile.process_signal(signal.astype(np.float32), sr)
    return df.iloc[0]


def extract_turns(signal: np.ndarray, sr: int, turns: list[tuple[float, float]]) -> pd.Series | None:
    """
    Ekstrak fitur per giliran bicara, lalu dirata-rata dengan bobot durasi.
    Dipakai untuk DAIC-WOZ, agar hanya suara peserta (bukan pewawancara) yang dihitung.
    """
    rows, weights = [], []
    for start, stop in turns:
        a, b = int(start * sr), int(stop * sr)
        seg = signal[a:b]
        dur = len(seg) / sr
        if dur < MIN_TURN_SEC:
            continue
        try:
            rows.append(extract_signal(seg, sr))
            weights.append(dur)
        except Exception:  # potongan rusak / hening total
            continue
    if not rows:
        return None
    mat = pd.DataFrame(rows)
    w = np.asarray(weights)
    return pd.Series(np.average(mat.values, axis=0, weights=w), index=mat.columns)


def has_speech(features: pd.Series) -> bool:
    """Cek sederhana: ada nada suara manusia dan segmen bersuara."""
    f0 = features.get("F0semitoneFrom27.5Hz_sma3nz_amean", 0.0)
    voiced = features.get("VoicedSegmentsPerSec", 0.0)
    return bool(f0 > 0 and voiced > 0.2 and not math.isnan(f0))
