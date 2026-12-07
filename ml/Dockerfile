# Layanan ML AMARTA: openSMILE + XGBoost (FastAPI)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=7860
RUN apt-get update && apt-get install -y --no-install-recommends libsndfile1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY features.py service.py ./
# Folder model/ hasil train.py (tidak ada di git karena lisensi DAIC-WOZ).
# Salin ke sini sebelum build, atau mount saat runtime lewat MODEL_DIR.
COPY model/ ./model/

# Jalankan sebagai pengguna non-root
RUN useradd -m appuser
USER appuser

EXPOSE 7860
CMD ["sh", "-c", "uvicorn service:app --host 0.0.0.0 --port ${PORT}"]
