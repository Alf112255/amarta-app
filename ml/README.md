# Analisis Suara AMARTA

Pipeline analisis suara:

```
Aplikasi (rekam suara)
  └─ ubah ke WAV 16 kHz mono (di browser)
      └─ Supabase Edge Function `analyze-voice-emotion`
          ├─ Layanan ML (folder ini, Python/FastAPI)
          │    ├─ openSMILE  → 88 fitur suara (eGeMAPSv02)
          │    └─ XGBoost    → indikasi gejala depresi (dilatih dari DAIC-WOZ)
          └─ Gemini          → penjelasan & saran dalam Bahasa Indonesia
```

| Bagian | Peran |
| --- | --- |
| **DAIC-WOZ** | Dataset pembanding & data latih. Wawancara klinis + skor kuesioner PHQ-8. |
| **openSMILE** | Ekstraksi fitur suara: nada, variasi nada, volume, jitter, shimmer, HNR, laju bicara, jeda, dll. |
| **XGBoost** | Memperkirakan indikasi gejala depresi (PHQ-8 ≥ 10) dan perkiraan skor PHQ-8 dari fitur suara. |
| **Gemini** | Menerjemahkan angka-angka menjadi penjelasan yang empatik dan saran praktis. |

> **Penting:** hasilnya adalah **skrining, bukan diagnosis**. Lihat bagian [Batasan](#batasan).

---

## 1. Dapatkan dataset DAIC-WOZ

DAIC-WOZ **tidak bisa diunduh bebas**. Dataset ini dirilis oleh USC Institute for Creative Technologies
hanya untuk **riset akademik** setelah menandatangani perjanjian lisensi (EULA).

1. Buka https://dcapswoz.ict.usc.edu/ dan ajukan permohonan (biasanya perlu email institusi/kampus
   dan tanda tangan EULA, kadang oleh dosen/pembimbing).
2. Setelah disetujui, unduh semua file `XXX_P.zip` beserta:
   `train_split_Depression_AVEC2017.csv`, `dev_split_Depression_AVEC2017.csv`, `full_test_split.csv`.
3. Ekstrak ke `ml/data/daic-woz/` sehingga strukturnya:

```
ml/data/daic-woz/
  train_split_Depression_AVEC2017.csv
  dev_split_Depression_AVEC2017.csv
  full_test_split.csv
  300_P/300_AUDIO.wav
  300_P/300_TRANSCRIPT.csv
  ...
```

⚠️ **Jangan commit** dataset atau model hasil latihan ke GitHub. Repo ini publik dan EULA DAIC-WOZ
melarang redistribusi. Folder `data/`, `cache/`, dan `model/` sudah ada di `.gitignore`.

⚠️ **Lisensi:** EULA DAIC-WOZ umumnya membatasi penggunaan untuk riset non-komersial. Pastikan
penggunaan di aplikasi AMARTA (misalnya untuk tugas akhir/penelitian) sesuai dengan perjanjian yang
kamu tanda tangani. Jika AMARTA akan dipakai komersial, kamu perlu izin tertulis dari USC ICT atau
dataset lain.

## 2. Latih model

Butuh Python 3.10–3.12.

```bash
cd ml
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python train.py --data data/daic-woz --out model
```

Yang dilakukan `train.py`:
1. Mengambil hanya giliran bicara **peserta** dari tiap wawancara (suara pewawancara "Ellie" dibuang)
   berdasarkan transkrip.
2. Mengekstrak 88 fitur eGeMAPS dengan openSMILE per giliran bicara, lalu merata-ratakannya
   (berbobot durasi). Hasil disimpan di `cache/` agar proses ulang cepat.
3. Melatih dua model XGBoost pada split *train*:
   - klasifikasi: PHQ-8 ≥ 10 (indikasi depresi), dengan bobot kelas karena data tidak seimbang
   - regresi: perkiraan skor PHQ-8 (0–24)
4. Memilih ambang batas terbaik di split *dev*, lalu mengevaluasi di *dev* dan *test*.
5. Menyimpan distribusi fitur kunci peserta DAIC-WOZ sebagai **pembanding** hasil pengguna.

Hasilnya ada di `model/`: `model_clf.json`, `model_reg.json`, `meta.json` (termasuk metrik evaluasi).
Ekstraksi fitur dari ~190 wawancara bisa memakan waktu 30–60 menit.

**Sebagai gambaran:** model berbasis suara saja pada DAIC-WOZ di literatur biasanya mencapai F1
sekitar 0,5–0,7 untuk kelas depresi. Cek `meta.json` → `metrics` untuk hasilmu sendiri.

## 3. Jalankan layanan ML

Uji di komputer sendiri:

```bash
ML_API_KEY=rahasia-panjang uvicorn service:app --port 7860
# cek: http://localhost:7860/health  → "model_ready": true
```

Tanpa folder `model/`, layanan tetap jalan tetapi hanya mengembalikan fitur akustik
(`"model_ready": false`, tanpa prediksi).

### Deploy ke Hugging Face Spaces (gratis, disarankan)

1. Buat Space baru di https://huggingface.co/new-space:
   - SDK: **Docker**
   - Visibility: **Private** (wajib, agar file model tidak bisa diunduh orang lain)
2. Unggah isi folder `ml/` **beserta folder `model/`**: `Dockerfile`, `requirements.txt`,
   `features.py`, `service.py`, `model/`.
3. Tambahkan di bagian atas `README.md` milik Space:
   ```yaml
   ---
   title: AMARTA Voice ML
   sdk: docker
   app_port: 7860
   ---
   ```
4. Di **Settings → Variables and secrets**, tambahkan secret `ML_API_KEY` (string acak yang panjang).
5. Buat token akses di https://huggingface.co/settings/tokens (tipe **Read**). Token ini dipakai
   Supabase untuk mengakses Space privat.
6. URL layanan: `https://<username>-<nama-space>.hf.space`

Catatan: Space gratis akan "tidur" bila lama tidak dipakai, jadi analisis pertama setelahnya bisa
lambat (±30–60 detik).

Alternatif lain: Google Cloud Run, Render, atau Railway (pakai `Dockerfile` yang sama, dan
pastikan folder `model/` ikut di-build).

## 4. Atur Supabase

Di Supabase Dashboard → **Edge Functions → Secrets**, tambahkan:

| Secret | Isi |
| --- | --- |
| `ML_SERVICE_URL` | URL layanan ML, mis. `https://username-amarta-voice.hf.space` |
| `ML_API_KEY` | sama persis dengan `ML_API_KEY` di layanan ML |
| `ML_SERVICE_TOKEN` | token Hugging Face (Read), jika Space-nya privat |
| `GEMINI_API_KEY` | API key dari https://aistudio.google.com/apikey (jika kosong, memakai `LOVABLE_API_KEY` seperti fitur chat) |
| `GEMINI_MODEL` | opsional, default `gemini-2.5-flash` |

Lalu deploy fungsinya:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase functions deploy analyze-voice-emotion
```

⚠️ Pastikan `<project-ref>` sama dengan project yang dipakai aplikasi (`VITE_SUPABASE_PROJECT_ID` di
`.env`). Saat ini `supabase/config.toml` berisi `project_id` yang berbeda dari `.env`.

## Batasan

- **Bukan diagnosis.** Hasilnya hanya skrining otomatis. Aplikasi selalu menampilkan pengingat ini
  dan mengarahkan ke psikolog atau layanan SEJIWA 119 ext. 8 jika ada indikasi.
- **Bahasa & budaya:** DAIC-WOZ berisi wawancara berbahasa Inggris dengan peserta di AS. Pola suara
  penutur Bahasa Indonesia bisa berbeda.
- **Kualitas rekaman:** DAIC-WOZ direkam dengan headset di ruangan tenang, sedangkan pengguna
  merekam lewat mikrofon ponsel. Perbedaan ini bisa menggeser hasil, terutama fitur volume.
- **Panjang rekaman:** model dilatih dari wawancara ±15 menit, sedangkan aplikasi merekam 10–90
  detik. Rekaman yang lebih panjang (30 detik+) memberi hasil yang lebih stabil.
- **Ukuran data:** hanya ±140 peserta berlabel untuk latihan dan validasi, sehingga model sederhana
  dan rentan keliru.
