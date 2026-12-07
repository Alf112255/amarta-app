"""
Melatih model XGBoost untuk mengenali kesan EMOSI dari suara.

Dataset (bebas diunduh untuk penggunaan non-komersial):
  - RAVDESS  https://zenodo.org/records/1188976   (file Audio_Speech_Actors_01-24.zip)
             Lisensi CC BY-NC-SA 4.0 -> cantumkan atribusi, non-komersial
  - CREMA-D  https://github.com/CheyneyComputerScience/CREMA-D   (folder AudioWAV)
             Lisensi Open Database License (ODbL)

Pemakaian (boleh salah satu atau keduanya):
    python train_emotion.py --ravdess data/ravdess --cremad data/crema-d/AudioWAV --out model

Hasil di folder --out:
    emotion_clf.json    XGBoost klasifikasi 6 emosi
    emotion_meta.json   daftar emosi, metrik evaluasi, matriks kebingungan

Evaluasi memakai pembagian per-PEMBICARA (aktor di data uji tidak pernah muncul di data latih),
supaya angka akurasinya jujur untuk suara orang baru.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from fractions import Fraction
from pathlib import Path

import numpy as np
import pandas as pd
import soundfile as sf
import xgboost as xgb
from scipy.signal import resample_poly
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.utils.class_weight import compute_sample_weight

from features import FEATURE_NAMES, SAMPLE_RATE, extract_signal

# Label gabungan (Bahasa Indonesia). "Kaget" dari RAVDESS dibuang karena tidak ada di CREMA-D.
EMOTIONS = ["netral", "senang", "sedih", "marah", "takut", "jijik"]

RAVDESS_CODES = {"01": "netral", "02": "netral", "03": "senang", "04": "sedih",
                 "05": "marah", "06": "takut", "07": "jijik"}
CREMAD_CODES = {"NEU": "netral", "HAP": "senang", "SAD": "sedih",
                "ANG": "marah", "FEA": "takut", "DIS": "jijik"}


def list_ravdess(root: Path) -> list[tuple[Path, str, str]]:
    # Nama file: 03-01-EE-II-SS-RR-AA.wav  (03 = audio saja, 01 = bicara, EE = emosi, AA = aktor)
    items = []
    for f in sorted(root.rglob("*.wav")):
        parts = f.stem.split("-")
        if len(parts) == 7 and parts[0] == "03" and parts[1] == "01" and parts[2] in RAVDESS_CODES:
            items.append((f, RAVDESS_CODES[parts[2]], f"ravdess_{parts[6]}"))
    return items


def list_cremad(root: Path) -> list[tuple[Path, str, str]]:
    # Nama file: 1001_DFA_ANG_XX.wav  (aktor_kalimat_emosi_intensitas)
    items = []
    for f in sorted(root.glob("*.wav")):
        m = re.match(r"(\d{4})_[A-Z]{3}_([A-Z]{3})_[A-Z]{2}$", f.stem)
        if m and m.group(2) in CREMAD_CODES:
            items.append((f, CREMAD_CODES[m.group(2)], f"cremad_{m.group(1)}"))
    return items


def load_16k(path: Path) -> np.ndarray:
    signal, sr = sf.read(path, dtype="float32", always_2d=False)
    if signal.ndim > 1:
        signal = signal.mean(axis=1)
    if sr != SAMPLE_RATE:
        frac = Fraction(SAMPLE_RATE, sr).limit_denominator(1000)
        signal = resample_poly(signal, frac.numerator, frac.denominator).astype(np.float32)
    return signal


def build(items, cache_file: Path) -> pd.DataFrame:
    cached = pd.read_csv(cache_file) if cache_file.exists() else pd.DataFrame()
    done = set(cached["path"]) if len(cached) else set()
    rows = []
    for i, (path, label, speaker) in enumerate(items, 1):
        if str(path) in done:
            continue
        if i % 200 == 0:
            print(f"  ekstraksi {i}/{len(items)}")
        try:
            feats = extract_signal(load_16k(path))
        except Exception as exc:
            print(f"  [lewati] {path.name}: {exc}")
            continue
        row = feats.reindex(FEATURE_NAMES).to_dict()
        row.update(path=str(path), label=label, speaker=speaker)
        rows.append(row)
    df = pd.concat([cached, pd.DataFrame(rows)], ignore_index=True)
    df.to_csv(cache_file, index=False)
    known = {str(p) for p, _, _ in items}
    return df[df["path"].isin(known)].reset_index(drop=True)


def main() -> None:
    ap = argparse.ArgumentParser(description="Latih model emosi AMARTA (RAVDESS + CREMA-D)")
    ap.add_argument("--ravdess", type=Path, help="folder RAVDESS (berisi Actor_01 .. Actor_24)")
    ap.add_argument("--cremad", type=Path, help="folder CREMA-D AudioWAV")
    ap.add_argument("--out", type=Path, default=Path("model"))
    ap.add_argument("--cache", type=Path, default=Path("cache"))
    ap.add_argument("--test-size", type=float, default=0.2, help="porsi pembicara untuk data uji")
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()
    if not args.ravdess and not args.cremad:
        ap.error("isi minimal salah satu: --ravdess atau --cremad")

    items, sources = [], []
    if args.ravdess:
        items += list_ravdess(args.ravdess)
        sources.append("RAVDESS")
    if args.cremad:
        items += list_cremad(args.cremad)
        sources.append("CREMA-D")
    print(f"{len(items)} file audio dari {', '.join(sources)}")
    if not items:
        raise SystemExit("Tidak ada file yang cocok. Periksa path folder dataset.")

    args.out.mkdir(parents=True, exist_ok=True)
    args.cache.mkdir(parents=True, exist_ok=True)
    df = build(items, args.cache / "emotion_features.csv")

    y = df["label"].map({e: i for i, e in enumerate(EMOTIONS)}).values
    X = df[FEATURE_NAMES]
    groups = df["speaker"].values

    split = GroupShuffleSplit(n_splits=1, test_size=args.test_size, random_state=args.seed)
    tr, te = next(split.split(X, y, groups))

    params = dict(
        n_estimators=600, max_depth=5, learning_rate=0.05, subsample=0.8, colsample_bytree=0.6,
        min_child_weight=2, reg_lambda=1.0, objective="multi:softprob", eval_metric="mlogloss",
        random_state=args.seed, n_jobs=-1,
    )
    model = xgb.XGBClassifier(**params)
    model.fit(X.iloc[tr], y[tr], sample_weight=compute_sample_weight("balanced", y[tr]))

    pred = model.predict(X.iloc[te])
    per_class = f1_score(y[te], pred, average=None, labels=range(len(EMOTIONS)), zero_division=0)
    metrics = {
        "n_train": int(len(tr)),
        "n_test": int(len(te)),
        "n_test_speakers": int(len(set(groups[te]))),
        "accuracy": round(float(accuracy_score(y[te], pred)), 3),
        "f1_macro": round(float(f1_score(y[te], pred, average="macro")), 3),
        "f1_per_emotion": {e: round(float(f), 3) for e, f in zip(EMOTIONS, per_class)},
        "confusion_matrix": confusion_matrix(y[te], pred, labels=range(len(EMOTIONS))).tolist(),
        "chance_level": round(1 / len(EMOTIONS), 3),
    }

    # Model akhir dilatih ulang dengan SEMUA data agar lebih kuat
    final = xgb.XGBClassifier(**params)
    final.fit(X, y, sample_weight=compute_sample_weight("balanced", y))
    final.save_model(args.out / "emotion_clf.json")

    meta = {
        "datasets": sources,
        "feature_set": "openSMILE eGeMAPSv02 Functionals",
        "feature_names": FEATURE_NAMES,
        "emotions": EMOTIONS,
        "n_files": int(len(df)),
        "n_speakers": int(len(set(groups))),
        "metrics": metrics,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    (args.out / "emotion_meta.json").write_text(json.dumps(meta, indent=2))
    print("\nSelesai.")
    print(json.dumps({k: v for k, v in metrics.items() if k != "confusion_matrix"}, indent=2))


if __name__ == "__main__":
    main()
