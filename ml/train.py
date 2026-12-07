"""
Melatih model XGBoost dari dataset DAIC-WOZ.

Pemakaian:
    python train.py --data data/daic-woz --out model

Struktur folder DAIC-WOZ yang diharapkan (setelah semua zip diekstrak):
    data/daic-woz/
        train_split_Depression_AVEC2017.csv
        dev_split_Depression_AVEC2017.csv
        full_test_split.csv                (opsional, untuk evaluasi akhir)
        300_P/300_AUDIO.wav
        300_P/300_TRANSCRIPT.csv
        ...

Hasil di folder --out:
    model_clf.json   XGBoost klasifikasi (indikasi depresi: PHQ-8 >= 10)
    model_reg.json   XGBoost regresi (perkiraan skor PHQ-8, 0-24)
    meta.json        nama fitur, ambang batas, metrik evaluasi, dan
                     distribusi fitur peserta DAIC-WOZ (sebagai pembanding)
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import soundfile as sf
import xgboost as xgb
from sklearn.metrics import (
    balanced_accuracy_score,
    f1_score,
    mean_absolute_error,
    roc_auc_score,
)

from features import FEATURE_NAMES, KEY_FEATURES, SAMPLE_RATE, extract_turns

QUANTILES = list(range(0, 101, 5))


# ---------------------------------------------------------------- data loading
def read_split(path: Path) -> pd.DataFrame:
    """Baca file split; nama kolom di file test berbeda (PHQ_Binary vs PHQ8_Binary)."""
    df = pd.read_csv(path)
    df.columns = [c.strip() for c in df.columns]
    rename = {"PHQ_Binary": "PHQ8_Binary", "PHQ_Score": "PHQ8_Score", "participant_ID": "Participant_ID"}
    df = df.rename(columns=rename)
    keep = [c for c in ["Participant_ID", "PHQ8_Binary", "PHQ8_Score", "Gender"] if c in df.columns]
    return df[keep]


def participant_turns(transcript: Path) -> list[tuple[float, float]]:
    """Ambil waktu bicara peserta (bukan Ellie, si pewawancara) dari transkrip."""
    t = pd.read_csv(transcript, sep="\t")
    t.columns = [c.strip().lower() for c in t.columns]
    t = t[t["speaker"].astype(str).str.strip().str.lower() == "participant"]
    turns: list[tuple[float, float]] = []
    for start, stop in zip(t["start_time"].astype(float), t["stop_time"].astype(float)):
        # Gabungkan baris yang bersambung (jeda < 0.5 detik) menjadi satu giliran
        if turns and start - turns[-1][1] < 0.5:
            turns[-1] = (turns[-1][0], stop)
        else:
            turns.append((start, stop))
    return turns


def load_audio(path: Path) -> np.ndarray:
    signal, sr = sf.read(path, dtype="float32", always_2d=False)
    if signal.ndim > 1:
        signal = signal.mean(axis=1)
    if sr != SAMPLE_RATE:
        raise ValueError(f"{path.name}: sample rate {sr}, diharapkan {SAMPLE_RATE}")
    return signal


def extract_participant(data_dir: Path, pid: int, cache_dir: Path) -> pd.Series | None:
    cache = cache_dir / f"{pid}.csv"
    if cache.exists():
        return pd.read_csv(cache, index_col=0).iloc[:, 0]
    folder = data_dir / f"{pid}_P"
    audio, transcript = folder / f"{pid}_AUDIO.wav", folder / f"{pid}_TRANSCRIPT.csv"
    if not audio.exists() or not transcript.exists():
        print(f"  [lewati] {pid}: file audio/transkrip tidak ditemukan")
        return None
    feats = extract_turns(load_audio(audio), SAMPLE_RATE, participant_turns(transcript))
    if feats is None:
        print(f"  [lewati] {pid}: tidak ada potongan suara yang valid")
        return None
    feats.to_frame("value").to_csv(cache)
    return feats


def build_matrix(data_dir: Path, split: pd.DataFrame, cache_dir: Path, name: str) -> pd.DataFrame:
    rows = []
    for i, r in enumerate(split.itertuples(index=False), 1):
        pid = int(r.Participant_ID)
        print(f"[{name}] {i}/{len(split)} peserta {pid}")
        feats = extract_participant(data_dir, pid, cache_dir)
        if feats is None:
            continue
        row = feats.reindex(FEATURE_NAMES).to_dict()
        row.update(Participant_ID=pid, PHQ8_Binary=int(r.PHQ8_Binary), PHQ8_Score=float(r.PHQ8_Score))
        rows.append(row)
    return pd.DataFrame(rows)


# ---------------------------------------------------------------- training
def best_threshold(y: np.ndarray, proba: np.ndarray) -> float:
    """Ambang batas yang memaksimalkan F1 pada data validasi."""
    best_t, best_f1 = 0.5, -1.0
    for t in np.arange(0.2, 0.81, 0.02):
        f1 = f1_score(y, (proba >= t).astype(int), zero_division=0)
        if f1 > best_f1:
            best_t, best_f1 = float(t), f1
    return round(best_t, 2)


def evaluate(y_bin, y_score, proba, pred_score, threshold) -> dict:
    pred = (proba >= threshold).astype(int)
    out = {
        "n": int(len(y_bin)),
        "f1_depressed": round(float(f1_score(y_bin, pred, zero_division=0)), 3),
        "f1_macro": round(float(f1_score(y_bin, pred, average="macro", zero_division=0)), 3),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_bin, pred)), 3),
        "mae_phq8": round(float(mean_absolute_error(y_score, pred_score)), 2),
    }
    if len(set(y_bin)) > 1:
        out["roc_auc"] = round(float(roc_auc_score(y_bin, proba)), 3)
    return out


def reference_stats(df: pd.DataFrame) -> dict:
    """Distribusi fitur kunci peserta DAIC-WOZ, dipakai sebagai pembanding hasil pengguna."""
    ref = {}
    for name in KEY_FEATURES:
        col = df[name].dropna()
        ref[name] = {
            "quantiles": [float(np.percentile(col, q)) for q in QUANTILES],
            "median_not_depressed": float(df.loc[df.PHQ8_Binary == 0, name].median()),
            "median_depressed": float(df.loc[df.PHQ8_Binary == 1, name].median()),
        }
    return ref


def main() -> None:
    ap = argparse.ArgumentParser(description="Latih model XGBoost AMARTA dari DAIC-WOZ")
    ap.add_argument("--data", type=Path, required=True, help="folder DAIC-WOZ")
    ap.add_argument("--out", type=Path, default=Path("model"))
    ap.add_argument("--cache", type=Path, default=Path("cache"))
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    args.cache.mkdir(parents=True, exist_ok=True)

    train = build_matrix(args.data, read_split(args.data / "train_split_Depression_AVEC2017.csv"), args.cache, "train")
    dev = build_matrix(args.data, read_split(args.data / "dev_split_Depression_AVEC2017.csv"), args.cache, "dev")
    test_path = args.data / "full_test_split.csv"
    test = build_matrix(args.data, read_split(test_path), args.cache, "test") if test_path.exists() else None

    X_tr, X_dev = train[FEATURE_NAMES], dev[FEATURE_NAMES]
    y_tr, y_dev = train.PHQ8_Binary.values, dev.PHQ8_Binary.values

    # Data kecil (~100 peserta) & tidak seimbang: pohon dangkal + bobot kelas positif
    pos, neg = int(y_tr.sum()), int(len(y_tr) - y_tr.sum())
    common = dict(
        n_estimators=300, max_depth=3, learning_rate=0.03, subsample=0.8,
        colsample_bytree=0.6, min_child_weight=2, reg_lambda=1.0, random_state=args.seed,
    )
    clf = xgb.XGBClassifier(**common, scale_pos_weight=neg / max(pos, 1), eval_metric="logloss")
    clf.fit(X_tr, y_tr)
    reg = xgb.XGBRegressor(**common, objective="reg:squarederror")
    reg.fit(X_tr, train.PHQ8_Score.values)

    proba_dev = clf.predict_proba(X_dev)[:, 1]
    threshold = best_threshold(y_dev, proba_dev)
    metrics = {"dev": evaluate(y_dev, dev.PHQ8_Score.values, proba_dev, reg.predict(X_dev), threshold)}
    if test is not None and len(test):
        metrics["test"] = evaluate(
            test.PHQ8_Binary.values, test.PHQ8_Score.values,
            clf.predict_proba(test[FEATURE_NAMES])[:, 1], reg.predict(test[FEATURE_NAMES]), threshold,
        )

    clf.save_model(args.out / "model_clf.json")
    reg.save_model(args.out / "model_reg.json")
    meta = {
        "dataset": "DAIC-WOZ (AVEC 2017 split)",
        "feature_set": "openSMILE eGeMAPSv02 Functionals",
        "feature_names": FEATURE_NAMES,
        "threshold": threshold,
        "label": "PHQ-8 >= 10",
        "n_train": int(len(train)),
        "n_train_depressed": pos,
        "metrics": metrics,
        "reference": reference_stats(pd.concat([train, dev], ignore_index=True)),
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    (args.out / "meta.json").write_text(json.dumps(meta, indent=2))

    print("\nSelesai. Ambang batas:", threshold)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
