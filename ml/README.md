# Analisis Suara AMARTA

Pipeline analisis suara:

```
Aplikasi (rekam suara)
  └─ ubah ke WAV 16 kHz mono (di browser)
      └─ Fungsi Vercel /api/voice (Python, folder api/)
          ├─ cek login Supabase
          ├─ openSMILE  → 88 fitur suara (eGeMAPSv02)
          ├─ XGBoost    → kesan emosi suara (dilatih dari RAVDESS + CREMA-D)
          ├─ XGBoost    → indikasi gejala depresi (dilatih dari DAIC-WOZ, opsional)
          └─ Gemini     → penjelasan & saran dalam Bahasa Indonesia
```

Folder `ml/` berisi skrip **pelatihan** model; folder `api/` berisi fungsi yang dipakai aplikasi.

| Bagian | Peran |
| --- | --- |
| **DAIC-WOZ** | Dataset pembanding & data latih. Wawancara klinis + skor kuesioner PHQ-8. |
| **openSMILE** | Ekstraksi fitur suara: nada, variasi nada, volume, jitter, shimmer, HNR, laju bicara, jeda, dll. |
| **XGBoost** | Model 1: indikasi gejala depresi (PHQ-8 ≥ 10) dan perkiraan skor PHQ-8. Model 2: kesan emosi (netral, senang, sedih, marah, takut, jijik). |
| **RAVDESS + CREMA-D** | Dataset emosi yang bebas diunduh, untuk melatih model 2. |
| **Gemini** | Menerjemahkan angka-angka menjadi penjelasan yang empatik dan saran praktis. |

> **Penting:** hasilnya adalah **skrining, bukan diagnosis**. Lihat bagian [Batasan](#batasan).

Kedua model **opsional dan berdiri sendiri**. Layanan memuat model yang file-nya ada di folder `model/`.
Jadi kamu bisa mulai dengan model emosi saja (datanya bebas diunduh) sambil menunggu akses DAIC-WOZ.

---

## 1a. Model emosi (RAVDESS + CREMA-D), bisa langsung

1. **RAVDESS**: unduh `Audio_Speech_Actors_01-24.zip` dari https://zenodo.org/records/1188976,
   ekstrak ke `ml/data/ravdess/` (berisi `Actor_01` … `Actor_24`).
   Lisensi CC BY-NC-SA 4.0: non-komersial, wajib mencantumkan atribusi.
2. **CREMA-D**: unduh folder `AudioWAV` dari https://github.com/CheyneyComputerScience/CREMA-D
   (memakai Git LFS: `git lfs install && git clone https://github.com/CheyneyComputerScience/CREMA-D.git`),
   lalu letakkan di `ml/data/crema-d/AudioWAV/`. Lisensi Open Database License.
3. Latih (setelah langkah instalasi di bagian 2):

```bash
python train_emotion.py --ravdess data/ravdess --cremad data/crema-d/AudioWAV --out model
```

Hasilnya `model/emotion_clf.json` dan `model/emotion_meta.json`. Akurasi diuji pada **aktor yang tidak
pernah dilihat model** (pembagian per pembicara), lalu model akhir dilatih ulang dengan semua data.
Hasil pelatihan model yang dipakai aplikasi (RAVDESS + CREMA-D lengkap, 8.690 klip, 115 aktor):
**akurasi 51,9%**, F1 makro 0,51 pada 23 aktor yang tidak dilihat saat latihan (tebakan acak = 16,7%).
Per emosi (F1): marah 0,69 · netral 0,54 · sedih 0,52 · senang 0,48 · takut 0,45 · jijik 0,41.
(Dengan CREMA-D saja, uji awal mencapai 56,6%; gabungan dua dataset dengan gaya rekaman berbeda
lebih sulit, tetapi menghasilkan model yang lebih beragam suaranya.) Model ini belajar dari suara
aktor yang memerankan emosi, sehingga pada suara sehari-hari hasilnya lebih samar.

Atribusi yang perlu dicantumkan di aplikasi/laporan:
- Livingstone & Russo (2018). *The Ryerson Audio-Visual Database of Emotional Speech and Song (RAVDESS)*. PLoS ONE.
- Cao dkk. (2014). *CREMA-D: Crowd-sourced Emotional Multimodal Actors Dataset*. IEEE Trans. Affective Computing.

## 1b. Model depresi: dapatkan dataset DAIC-WOZ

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

## 3. Simpan model di repo model privat Hugging Face

Repo **model** Hugging Face gratis dan bisa privat (yang berbayar hanya *Space*).

1. Buat repo model privat di https://huggingface.co/new (pilih **Private**), mis. `username/amarta-voice-models`.
2. Unggah isi folder `model/` (mis. `emotion_clf.json`, `emotion_meta.json`, dan nanti
   `model_clf.json`, `model_reg.json`, `meta.json` dari DAIC-WOZ) ke repo itu.
3. Buat token **Read** di https://huggingface.co/settings/tokens untuk dipakai server.

## 4. Deploy di Vercel (cara utama, gratis)

Analisis suara berjalan sebagai fungsi Python Vercel di `api/voice.py`, ikut ter-deploy bersama
aplikasi setiap kali `main` diperbarui. Fungsi ini memeriksa login Supabase pengguna, menjalankan
openSMILE + XGBoost, lalu meminta Gemini menyusun penjelasan.

Agar muat di batas ukuran Vercel, fungsi ini tidak memakai paket `opensmile` lengkap (yang menarik
pandas/pyarrow/scipy). Library inti openSMILE (`libSMILEapi.so` + konfigurasi eGeMAPS) diambil dari
wheel resmi di PyPI saat cold start dan diverifikasi SHA-256. Hasil fiturnya identik dengan paket
lengkap yang dipakai saat pelatihan (sudah diuji: selisih 0).

Di Vercel → Project → **Settings → Environment Variables**, tambahkan:

| Variabel | Isi |
| --- | --- |
| `HF_MODEL_REPO` | repo model privat, mis. `ali234578/amarta-voice-models` |
| `HF_TOKEN` | token Hugging Face (cukup **Read**) |
| `GEMINI_API_KEY` | API key dari https://aistudio.google.com/apikey, khusus analisis suara. Fitur chat tetap memakai `LOVABLE_API_KEY` miliknya sendiri. |
| `GEMINI_MODEL` | opsional. Jika kosong, dicoba berurutan `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-flash-latest` (otomatis pindah jika model penuh atau dihentikan Google) |

Lalu **Redeploy**. Cek status di `https://<domain-aplikasi>/api/voice` (GET) →
`emotion_model_ready`, `depression_model_ready`, `gemini_configured`.

Model diunduh dari Hugging Face sekali per *cold start* (±12 MB), jadi analisis pertama setelah
lama tidak dipakai butuh beberapa detik lebih lama.

## Alternatif: server Docker (`service.py`)

`service.py` + `Dockerfile` di folder ini adalah versi server mandiri (FastAPI) untuk host lain
seperti Google Cloud Run, Render, atau Railway. Model diunduh otomatis dari repo model privat jika
env `HF_MODEL_REPO` dan `HF_TOKEN` diisi. Fungsi Supabase `analyze-voice-emotion` bisa dipakai
sebagai perantara ke server ini (secret `ML_SERVICE_URL`, `ML_API_KEY`, `GEMINI_API_KEY`).

```bash
ML_API_KEY=rahasia-panjang uvicorn service:app --port 7860
# cek: http://localhost:7860/health
```

## Batasan

- **Emosi diperankan:** RAVDESS dan CREMA-D berisi aktor yang membaca kalimat dengan emosi tertentu.
  Emosi alami biasanya jauh lebih halus, jadi hasil model emosi sebaiknya dibaca sebagai "kesan nada".
- **Bukan diagnosis.** Hasilnya hanya skrining otomatis. Aplikasi selalu menampilkan pengingat ini
  dan mengarahkan ke psikolog atau layanan SEJIWA 119 ext. 8 jika ada indikasi.
- **Bahasa & budaya:** DAIC-WOZ berisi wawancara berbahasa Inggris dengan peserta di AS. Pola suara
  penutur Bahasa Indonesia bisa berbeda.
- **Kualitas rekaman:** DAIC-WOZ direkam dengan headset di ruangan tenang, sedangkan pengguna
  merekam lewat mikrofon ponsel. Perbedaan ini bisa menggeser hasil, terutama fitur volume.
- **Pemrosesan mikrofon:** aplikasi mematikan peredam bising, penguat otomatis, dan peredam gema
  bawaan browser, karena fitur-fitur itu mengubah volume dan kualitas suara yang diukur (pada uji,
  penguat otomatis menggandakan nilai "kekuatan suara").
- **Panjang rekaman:** model dilatih dari wawancara ±15 menit, sedangkan aplikasi merekam 10–90
  detik. Rekaman yang lebih panjang (30 detik+) memberi hasil yang lebih stabil.
- **Ukuran data:** hanya ±140 peserta berlabel untuk latihan dan validasi, sehingga model sederhana
  dan rentan keliru.
