# Layanan ML AMARTA: openSMILE + XGBoost (FastAPI)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=7860
RUN apt-get update && apt-get install -y --no-install-recommends libsndfile1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Folder model/ (jika ada saat build lokal) ikut tersalin; data/ dan cache/ dikecualikan lewat .dockerignore.
# Di server (mis. Render), model diunduh otomatis dari repo model privat Hugging Face
# saat menyala: isi env HF_MODEL_REPO dan HF_TOKEN.
COPY . .
RUN mkdir -p model

# Jalankan sebagai pengguna non-root
RUN useradd -m appuser && chown -R appuser /app
USER appuser

EXPOSE 7860
CMD ["sh", "-c", "uvicorn service:app --host 0.0.0.0 --port ${PORT}"]
