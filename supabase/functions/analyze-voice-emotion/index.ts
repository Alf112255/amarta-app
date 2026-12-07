// Analisis suara AMARTA
// Aplikasi -> (fungsi ini) -> Layanan ML (openSMILE + XGBoost, dilatih dari DAIC-WOZ) -> Gemini (interpretasi)
//
// Secret yang dibutuhkan (Supabase Dashboard -> Edge Functions -> Secrets):
//   ML_SERVICE_URL   URL layanan ML, mis. https://nama-space.hf.space
//   ML_API_KEY       kunci rahasia yang sama dengan di layanan ML
//   ML_SERVICE_TOKEN opsional, token Hugging Face (read) jika layanan ML di-host sebagai Space privat
//   GEMINI_API_KEY   API key Google AI Studio (jika kosong, memakai LOVABLE_API_KEY seperti fungsi chat)
//   GEMINI_MODEL     opsional, default gemini-2.5-flash

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

type MlResult = {
  model_ready: boolean;
  duration_sec: number;
  acoustic: Array<Record<string, unknown>>;
  prediction?: {
    probability: number;
    threshold: number;
    indicated: boolean;
    phq8_estimate: number;
    severity: { level: string; label: string };
    top_factors: Array<{ label: string; direction: string; impact: number }>;
  };
  emotion?: { label: string; confidence: number; probabilities: Record<string, number> };
  model?: Record<string, unknown>;
};

type Interpretation = {
  mood_label: string;
  summary: string;
  insights: string[];
  suggestions: string[];
  seek_help: boolean;
};

const SYSTEM_PROMPT = `Kamu adalah AMARTA, pendamping kesehatan mental yang hangat dan berlandaskan filosofi "Nrimo ing Pandum".
Tugasmu: menjelaskan hasil analisis suara kepada pengguna dalam Bahasa Indonesia yang santai, empatik, dan mudah dipahami.

Konteks data:
- Fitur akustik diekstrak dengan openSMILE (eGeMAPS). "percentile" = posisi pengguna dibanding peserta dataset riset DAIC-WOZ (0-100).
- Jika ada "prediction": model XGBoost yang dilatih pada DAIC-WOZ memperkirakan indikasi gejala depresi (PHQ-8 >= 10) dari suara.
  "probability" adalah keyakinan model, "phq8_estimate" perkiraan skor PHQ-8 (0-24), "top_factors" fitur yang paling memengaruhi.
- Jika "model_ready" false, tidak ada prediksi depresi.
- Jika ada "emotion": model XGBoost lain (dilatih dari rekaman aktor RAVDESS/CREMA-D) menebak kesan emosi suara
  ("label" + "probabilities"). Ini hanya kesan nada suara, bukan perasaan sebenarnya; gunakan dengan hati-hati,
  terutama jika "confidence" rendah (< 0.5).

Aturan penting:
1. Ini SKRINING, BUKAN DIAGNOSIS. Jangan pernah menyatakan pengguna "mengalami depresi". Pakai kata seperti "ada tanda", "cenderung", "mungkin".
2. Akurasi model terbatas dan rekaman ponsel berbeda dari rekaman riset; sampaikan dengan rendah hati tanpa menakut-nakuti.
3. Jelaskan 2-3 temuan akustik yang paling menonjol dengan bahasa awam (mis. "nada suaramu cenderung datar").
4. Beri 2-4 saran praktis dan lembut untuk hari ini.
5. Set "seek_help" true jika prediksi menunjukkan indikasi (indicated true) atau tingkat sedang ke atas. Saat itu, ajak dengan lembut untuk berbicara dengan psikolog (bisa lewat fitur Konsultasi AMARTA) atau layanan SEJIWA 119 ext. 8.
6. Jangan menyebut angka probabilitas mentah atau istilah teknis seperti "eGeMAPS", "XGBoost", "SHAP".
7. "mood_label": 1-3 kata yang menggambarkan kesan suara, mis. "Tenang", "Lelah", "Tertekan", "Bersemangat".
   Selaraskan dengan "emotion" jika ada dan cukup yakin.`;

async function interpret(result: MlResult): Promise<Interpretation | null> {
  const key = Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("LOVABLE_API_KEY");
  if (!key) return null;
  const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";

  const data = {
    model_ready: result.model_ready,
    duration_sec: result.duration_sec,
    acoustic: result.acoustic,
    prediction: result.prediction,
    emotion: result.emotion,
  };

  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: `Hasil analisis suara pengguna:\n${JSON.stringify(data)}` }] }],
      generationConfig: {
        temperature: 0.6,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            mood_label: { type: "STRING" },
            summary: { type: "STRING" },
            insights: { type: "ARRAY", items: { type: "STRING" } },
            suggestions: { type: "ARRAY", items: { type: "STRING" } },
            seek_help: { type: "BOOLEAN" },
          },
          required: ["mood_label", "summary", "insights", "suggestions", "seek_help"],
        },
      },
    }),
  });

  if (!resp.ok) {
    console.error("Gemini error", resp.status, await resp.text());
    return null;
  }
  const out = await resp.json();
  const text = out?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  try {
    return JSON.parse(text) as Interpretation;
  } catch {
    console.error("Gemini mengembalikan JSON tidak valid", text);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const mlUrl = Deno.env.get("ML_SERVICE_URL");
  if (!mlUrl) return json({ error: "Layanan analisis suara belum dikonfigurasi (ML_SERVICE_URL)." }, 503);

  let audio: Uint8Array<ArrayBuffer>;
  try {
    const body = await req.json();
    if (typeof body?.audio !== "string") return json({ error: "Field 'audio' (base64 WAV) wajib diisi." }, 400);
    audio = base64ToBytes(body.audio);
  } catch {
    return json({ error: "Body request tidak valid." }, 400);
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) return json({ error: "Rekaman terlalu besar. Maksimal sekitar 2 menit." }, 413);

  // 1) openSMILE + XGBoost di layanan ML
  const form = new FormData();
  form.append("file", new Blob([audio], { type: "audio/wav" }), "recording.wav");
  let mlResp: Response;
  try {
    mlResp = await fetch(`${mlUrl.replace(/\/$/, "")}/analyze`, {
      method: "POST",
      headers: {
        "X-API-Key": Deno.env.get("ML_API_KEY") ?? "",
        ...(Deno.env.get("ML_SERVICE_TOKEN") ? { Authorization: `Bearer ${Deno.env.get("ML_SERVICE_TOKEN")}` } : {}),
      },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (e) {
    console.error("ML service unreachable", e);
    return json({ error: "Layanan analisis suara sedang tidak bisa dihubungi. Coba lagi sebentar lagi." }, 502);
  }
  const ml = await mlResp.json().catch(() => ({}));
  if (!mlResp.ok) {
    // Pesan 4xx dari layanan ML sudah ramah pengguna (rekaman pendek / tidak ada suara)
    const msg = mlResp.status < 500 && ml?.detail ? ml.detail : "Analisis suara gagal diproses.";
    return json({ error: msg }, mlResp.status < 500 ? 422 : 502);
  }

  // 2) Interpretasi dengan Gemini (jika gagal, hasil ML tetap dikirim)
  let interpretation: Interpretation | null = null;
  try {
    interpretation = await interpret(ml as MlResult);
  } catch (e) {
    console.error("Gemini failed", e);
  }

  return json({ ...ml, interpretation });
});
