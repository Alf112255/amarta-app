"""
openSMILE versi ringan untuk Vercel.

Paket `opensmile` di PyPI menarik banyak dependensi besar (pandas, pyarrow, scipy) yang
membuat fungsi melebihi batas ukuran Vercel. Padahal intinya hanya library C
`libSMILEapi.so`, file konfigurasi eGeMAPS, dan pembungkus ctypes `lib.py` (cukup numpy).

Modul ini mengunduh wheel resmi opensmile dari PyPI saat cold start (diverifikasi SHA-256),
mengekstrak ketiga bagian itu ke /tmp, lalu menjalankan ekstraksi dengan cara yang sama
persis seperti `opensmile.Smile(eGeMAPSv02, Functionals)` yang dipakai saat pelatihan.
"""
from __future__ import annotations

import hashlib
import importlib.util
import os
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

WHEEL_URL = (
    "https://files.pythonhosted.org/packages/ec/09/a68af9ea0a241ddf52f12eab3d991b049ec416f5e1e58140d9d9c57c3685/"
    "opensmile-2.6.0-py3-none-manylinux_2_17_x86_64.whl"
)
WHEEL_SHA256 = "717ae9ad8c042ec000546b590a20a4a6c50b946d3c339936e10720dc57bcaa6f"
ROOT = Path(os.environ.get("SMILE_DIR", "/tmp/opensmile-2.6.0"))
CORE = ROOT / "opensmile" / "core"
CONFIG = CORE / "config"

_lib = None
_feature_names: list[str] | None = None


def _ensure_files() -> None:
    if (CORE / "lib.py").exists():
        return
    ROOT.mkdir(parents=True, exist_ok=True)
    wheel = ROOT / "opensmile.whl"
    with urllib.request.urlopen(WHEEL_URL, timeout=60) as resp:
        data = resp.read()
    if hashlib.sha256(data).hexdigest() != WHEEL_SHA256:
        raise RuntimeError("Checksum wheel opensmile tidak cocok")
    wheel.write_bytes(data)
    with zipfile.ZipFile(wheel) as zf:
        for name in zf.namelist():
            if name.startswith(("opensmile/core/bin/", "opensmile/core/config/")) or name == "opensmile/core/lib.py":
                zf.extract(name, ROOT)
    wheel.unlink()


def _load_lib():
    global _lib
    if _lib is None:
        _ensure_files()
        spec = importlib.util.spec_from_file_location("smile_lib", CORE / "lib.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        _lib = module
    return _lib


def _options(sampling_rate: int | None = None) -> dict:
    # Sama dengan opensmile.Smile._options() + _extract() untuk FeatureLevel.Functionals
    options = {
        "sink": str(CONFIG / "shared/standard_external_data_output_single.conf.inc"),
        "sinkLevel": "func",
        "bufferModeRbConf": str(CONFIG / "shared/BufferModeRb.conf.inc"),
        "frameModeFunctionalsConf": str(CONFIG / "shared/FrameModeFunctionals.conf.inc"),
        "source": str(CONFIG / "shared/standard_external_wave_input.conf.inc"),
    }
    if sampling_rate is not None:
        options["sampleRate"] = sampling_rate
        options["nBits"] = 16
    return options


def _new_smile(options: dict):
    lib = _load_lib()
    smile = lib.OpenSMILE()
    smile.initialize(config_file=str(CONFIG / "egemaps/v02/eGeMAPSv02.conf"), options=options, loglevel=2)
    return smile


def feature_names() -> list[str]:
    global _feature_names
    if _feature_names is None:
        smile = _new_smile(_options())
        n = smile.external_sink_get_num_elements("extsink")
        _feature_names = [smile.external_sink_get_element_name("extsink", i) for i in range(n)]
        smile.free()
    return _feature_names


def extract(signal: np.ndarray, sampling_rate: int) -> np.ndarray:
    """88 fitur eGeMAPSv02 (functionals) untuk sinyal mono float32 di rentang [-1, 1]."""
    feature_names()
    pcm = (signal.astype(np.float32) * 32768).astype(np.int16)
    rows: list[np.ndarray] = []

    def callback(data, meta):
        rows.append(data.copy())

    smile = _new_smile(_options(sampling_rate))
    smile.external_sink_set_callback_ex("extsink", callback)
    smile.external_audio_source_write_data("extsource", bytes(pcm))
    smile.external_audio_source_set_eoi("extsource")
    smile.run()
    smile.free()
    if not rows:
        return np.full(len(_feature_names), np.nan, dtype=np.float32)
    return np.asarray(rows[0], dtype=np.float32).reshape(-1)
