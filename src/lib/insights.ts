/**
 * Perhitungan insight AMARTA dari data riwayat pengguna (murni, tanpa akses jaringan).
 *
 * Skor ketahanan di sini adalah INDEKS SEDERHANA dari mood harian & kesan suara, bukan ukuran
 * klinis. Rumusnya sengaja transparan:
 *   - Tiap analisis suara diberi nilai 0..1 dari peluang emosinya (senang tinggi, sedih rendah),
 *     dicampur dengan perkiraan PHQ-8 jika model depresi aktif.
 *   - Tiap mood harian diberi nilai 0..1 (Senang 1 ... Cemas 0,15).
 *   - Skor harian = rata-rata nilai yang tersedia hari itu; skor ketahanan = rata-rata skor
 *     harian 7 hari terakhir x 100.
 */

export type VoiceRecord = {
  created_at: string;
  emotion_label: string | null;
  emotion_probs: Record<string, number> | null;
  acoustic: Record<string, number>;
  prediction: { phq8_estimate?: number; indicated?: boolean } | null;
  mood_label?: string | null;
  summary?: string | null;
};

export type MoodRecord = {
  entry_date: string;
  mood: number;
  note?: string | null;
  tags?: string[] | null;
  gratitude?: string | null;
};

export const MOODS = [
  { emoji: "😊", label: "Senang" },
  { emoji: "😐", label: "Biasa" },
  { emoji: "😔", label: "Sedih" },
  { emoji: "😰", label: "Cemas" },
  { emoji: "😡", label: "Marah" },
] as const;

const MOOD_VALENCE = [1, 0.6, 0.2, 0.15, 0.2];
const NEGATIVE_MOODS = new Set([2, 3, 4]);

export const EMOTION_VALENCE: Record<string, number> = {
  senang: 1, netral: 0.75, marah: 0.25, jijik: 0.25, takut: 0.15, sedih: 0.1,
};
export const EMOTIONS = ["senang", "netral", "sedih", "marah", "takut", "jijik"] as const;

export const METRICS = {
  pitch: { id: "F0semitoneFrom27.5Hz_sma3nz_amean", label: "Nada suara", unit: "Hz" },
  pitchVar: { id: "F0semitoneFrom27.5Hz_sma3nz_stddevNorm", label: "Variasi nada", unit: "" },
  loudness: { id: "loudness_sma3_amean", label: "Kekuatan suara", unit: "" },
  rate: { id: "VoicedSegmentsPerSec", label: "Laju bicara", unit: "segmen/detik" },
  pause: { id: "MeanUnvoicedSegmentLength", label: "Rata-rata jeda", unit: "detik" },
} as const;
export type MetricKey = keyof typeof METRICS;

const NEGATIVE_DAY_THRESHOLD = 0.4;
const DAY_MS = 86_400_000;

// ------------------------------------------------------------------ tanggal (zona waktu lokal)
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Senin dari minggu tanggal tersebut */
const weekStart = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// ------------------------------------------------------------------ nilai per catatan
export function voiceValence(v: VoiceRecord): number | null {
  let emotion: number | null = null;
  if (v.emotion_probs && Object.keys(v.emotion_probs).length) {
    emotion = Object.entries(v.emotion_probs).reduce((sum, [k, p]) => sum + p * (EMOTION_VALENCE[k] ?? 0.5), 0);
  } else if (v.emotion_label && v.emotion_label in EMOTION_VALENCE) {
    emotion = EMOTION_VALENCE[v.emotion_label];
  }
  const phq = v.prediction?.phq8_estimate;
  const depression = typeof phq === "number" ? 1 - Math.min(Math.max(phq, 0), 24) / 24 : null;
  return mean([emotion, depression].filter((x): x is number => x !== null));
}

export const moodValence = (mood: number) => MOOD_VALENCE[mood] ?? 0.5;

// ------------------------------------------------------------------ skor harian
export type DayScore = {
  date: string;
  score: number | null; // 0..100
  voiceCount: number;
  voiceValence: number | null;
  mood: number | null;
};

export function dailyScores(voices: VoiceRecord[], moods: MoodRecord[], days: number, today = new Date()): DayScore[] {
  const byDay = new Map<string, number[]>();
  for (const v of voices) {
    const val = voiceValence(v);
    if (val === null) continue;
    const key = dateKey(new Date(v.created_at));
    byDay.set(key, [...(byDay.get(key) ?? []), val]);
  }
  const moodByDay = new Map(moods.map((m) => [m.entry_date, m.mood]));

  const out: DayScore[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dateKey(addDays(today, -i));
    const vVal = mean(byDay.get(key) ?? []);
    const mood = moodByDay.get(key) ?? null;
    const parts = [vVal, mood !== null ? moodValence(mood) : null].filter((x): x is number => x !== null);
    const s = mean(parts);
    out.push({
      date: key,
      score: s === null ? null : Math.round(s * 100),
      voiceCount: byDay.get(key)?.length ?? 0,
      voiceValence: vVal,
      mood,
    });
  }
  return out;
}

// ------------------------------------------------------------------ skor ketahanan
export type Resilience = {
  score: number | null;
  previous: number | null;
  change: number | null;
  activeDays: number;
  status: { label: string; tone: "good" | "ok" | "attention" | "none" };
  last7: DayScore[];
};

export function resilience(voices: VoiceRecord[], moods: MoodRecord[], today = new Date()): Resilience {
  const days = dailyScores(voices, moods, 14, today);
  const prev7 = days.slice(0, 7);
  const last7 = days.slice(7);
  const avg = (ds: DayScore[]) => mean(ds.map((d) => d.score).filter((x): x is number => x !== null));
  const score = avg(last7);
  const previous = avg(prev7);
  const rounded = score === null ? null : Math.round(score);
  const status: Resilience["status"] =
    rounded === null
      ? { label: "Belum ada data", tone: "none" }
      : rounded >= 70
        ? { label: "Stabil", tone: "good" }
        : rounded >= 50
          ? { label: "Cukup", tone: "ok" }
          : { label: "Perlu perhatian", tone: "attention" };
  return {
    score: rounded,
    previous: previous === null ? null : Math.round(previous),
    change: score !== null && previous !== null ? Math.round(score - previous) : null,
    activeDays: last7.filter((d) => d.score !== null).length,
    status,
    last7,
  };
}

// ------------------------------------------------------------------ tren mingguan
export type WeekTrend = {
  weekStart: string;
  label: string; // mis. "1 Des"
  score: number | null;
  analyses: number;
  emotions: Record<string, number>; // jumlah emosi dominan per minggu
  metrics: Partial<Record<MetricKey, number>>;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function weeklyTrends(voices: VoiceRecord[], moods: MoodRecord[], weeks = 8, today = new Date()): WeekTrend[] {
  const firstWeek = addDays(weekStart(today), -7 * (weeks - 1));
  const span = Math.round((today.getTime() - firstWeek.getTime()) / DAY_MS) + 1;
  const days = dailyScores(voices, moods, span, today);

  const out: WeekTrend[] = [];
  for (let w = 0; w < weeks; w++) {
    const start = addDays(firstWeek, 7 * w);
    const end = addDays(start, 7);
    const inWeek = (d: Date) => d >= start && d < end;
    const weekVoices = voices.filter((v) => inWeek(new Date(v.created_at)));
    const weekDays = days.filter((d) => inWeek(parseKey(d.date)));

    const emotions: Record<string, number> = {};
    for (const v of weekVoices) {
      if (v.emotion_label) emotions[v.emotion_label] = (emotions[v.emotion_label] ?? 0) + 1;
    }
    const metrics: WeekTrend["metrics"] = {};
    for (const key of Object.keys(METRICS) as MetricKey[]) {
      const vals = weekVoices.map((v) => v.acoustic?.[METRICS[key].id]).filter((x): x is number => typeof x === "number");
      const m = mean(vals);
      if (m !== null) metrics[key] = Math.round(m * 1000) / 1000;
    }
    const s = mean(weekDays.map((d) => d.score).filter((x): x is number => x !== null));
    out.push({
      weekStart: dateKey(start),
      label: `${start.getDate()} ${MONTHS[start.getMonth()]}`,
      score: s === null ? null : Math.round(s),
      analyses: weekVoices.length,
      emotions,
      metrics,
    });
  }
  return out;
}

// ------------------------------------------------------------------ peringatan dini
export type Alert = {
  id: string;
  level: "info" | "warning" | "help";
  title: string;
  desc: string;
};

/** Rangkaian hari berturut-turut terpanjang yang memenuhi syarat (hari tanpa data memutus rangkaian) */
function longestStreak(days: DayScore[], test: (d: DayScore) => boolean): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = test(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function alerts(voices: VoiceRecord[], moods: MoodRecord[], today = new Date()): Alert[] {
  const out: Alert[] = [];
  if (!voices.length && !moods.length) return out;
  const days14 = dailyScores(voices, moods, 14, today);
  const last7 = days14.slice(7);

  // 1) Ada indikasi gejala depresi dari model dalam 14 hari terakhir
  const since14 = addDays(today, -13);
  const indicated = voices.find((v) => v.prediction?.indicated && new Date(v.created_at) >= since14);
  if (indicated) {
    out.push({
      id: "depression-indicated",
      level: "help",
      title: "Ada tanda yang perlu diperhatikan",
      desc: "Analisis suaramu baru-baru ini menunjukkan beberapa tanda gejala depresi. Ini bukan diagnosis, tapi bercerita ke psikolog bisa sangat membantu. Kamu juga bisa menghubungi SEJIWA 119 ext. 8.",
    });
  }

  // 2) Suara terdengar berat beberapa hari berturut-turut
  const voiceStreak = longestStreak(last7, (d) => d.voiceValence !== null && d.voiceValence < NEGATIVE_DAY_THRESHOLD);
  if (voiceStreak >= 3) {
    out.push({
      id: "voice-streak",
      level: "warning",
      title: `Suaramu terdengar lebih berat ${voiceStreak} hari berturut-turut`,
      desc: "Nada suaramu beberapa hari ini cenderung sedih, cemas, atau tegang. Coba luangkan waktu untuk istirahat dan ceritakan perasaanmu ke orang yang kamu percaya.",
    });
  }

  // 3) Mood negatif beberapa hari berturut-turut
  const moodStreak = longestStreak(last7, (d) => d.mood !== null && NEGATIVE_MOODS.has(d.mood));
  if (moodStreak >= 3) {
    out.push({
      id: "mood-streak",
      level: "warning",
      title: `Mood-mu kurang baik ${moodStreak} hari berturut-turut`,
      desc: "Kamu mencatat perasaan sedih, cemas, atau marah beberapa hari terakhir. Tidak apa-apa merasa begini; jika terasa berat, pertimbangkan untuk berkonsultasi.",
    });
  }

  // 4) Skor ketahanan turun dibanding minggu sebelumnya
  const r = resilience(voices, moods, today);
  const prevDays = days14.slice(0, 7).filter((d) => d.score !== null).length;
  if (r.change !== null && r.change <= -15 && r.activeDays >= 2 && prevDays >= 2) {
    out.push({
      id: "score-drop",
      level: "warning",
      title: `Skor ketahanan turun ${Math.abs(r.change)} poin`,
      desc: "Dibanding minggu lalu, kondisimu terlihat lebih menurun. Perhatikan pola tidur, makan, dan waktu istirahatmu minggu ini.",
    });
  }

  // 5) Suara makin monoton (variasi nada menurun)
  const pitchVar = (from: Date, to: Date) =>
    voices
      .filter((v) => {
        const t = new Date(v.created_at);
        return t >= from && t < to;
      })
      .map((v) => v.acoustic?.[METRICS.pitchVar.id])
      .filter((x): x is number => typeof x === "number");
  const tomorrow = addDays(today, 1);
  const recent = pitchVar(addDays(today, -6), tomorrow);
  const before = pitchVar(addDays(today, -13), addDays(today, -6));
  const recentMean = mean(recent);
  const beforeMean = mean(before);
  if (recent.length >= 2 && before.length >= 2 && recentMean !== null && beforeMean && recentMean < beforeMean * 0.8) {
    out.push({
      id: "monotone",
      level: "info",
      title: "Nada suaramu terdengar lebih datar",
      desc: "Variasi nada suaramu minggu ini lebih rendah dari minggu lalu. Suara yang lebih datar kadang muncul saat lelah atau kurang bersemangat.",
    });
  }

  // 6) Lama tidak check-in
  const lastActivity = Math.max(
    ...voices.map((v) => new Date(v.created_at).getTime()),
    ...moods.map((m) => parseKey(m.entry_date).getTime()),
  );
  const idleDays = Math.floor((addDays(today, 0).getTime() - lastActivity) / DAY_MS);
  if (idleDays >= 7) {
    out.push({
      id: "idle",
      level: "info",
      title: `Sudah ${idleDays} hari kamu belum check-in`,
      desc: "Yuk catat mood atau rekam suaramu hari ini, supaya AMARTA bisa terus memantau kondisimu.",
    });
  }

  const order = { help: 0, warning: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

/** Analisis suara terbaru dalam rentang jam tertentu (untuk sapaan chat) */
export function latestVoiceWithin(voices: VoiceRecord[], hours: number, now = new Date()): VoiceRecord | null {
  const latest = [...voices].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (!latest) return null;
  return now.getTime() - new Date(latest.created_at).getTime() <= hours * 3_600_000 ? latest : null;
}

// ------------------------------------------------------------------ Nrimo Tracker (Dashboard)
/**
 * Hari berturut-turut dengan aktivitas (mood/suara/chat/latihan). Jika hari ini belum ada
 * aktivitas, streak dihitung sampai kemarin (belum putus sampai hari ini berakhir).
 */
export function activityStreak(activeDates: Set<string>, today = new Date()): number {
  let day = activeDates.has(dateKey(today)) ? today : addDays(today, -1);
  let streak = 0;
  while (activeDates.has(dateKey(day))) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

export function timeAgo(iso: string, now = new Date()): string {
  const diffMin = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 1) return "baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24 && dateKey(new Date(iso)) === dateKey(now)) return `${hours} jam lalu`;
  const days = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(new Date(iso).getFullYear(), new Date(iso).getMonth(), new Date(iso).getDate()).getTime()) /
      DAY_MS,
  );
  if (days <= 1) return "kemarin";
  return `${days} hari lalu`;
}

export function greetingFor(now = new Date()): { text: string; isNight: boolean } {
  const h = now.getHours();
  if (h >= 4 && h < 11) return { text: "Selamat pagi", isNight: false };
  if (h >= 11 && h < 15) return { text: "Selamat siang", isNight: false };
  if (h >= 15 && h < 18) return { text: "Selamat sore", isNight: false };
  return { text: "Selamat malam", isNight: true };
}

export function trackerMessage(done: number, total: number, hasConcern: boolean): string {
  if (hasConcern && done < total) return "Beberapa hari ini terasa berat, ya. Pelan-pelan saja, kamu tidak sendirian 🌿";
  if (done >= total) return "Semua ritual selesai. Terima kasih sudah merawat dirimu hari ini ✨";
  if (done === 0) return "Hai! Mulai dari yang paling ringan dulu, catat perasaanmu hari ini 🌿";
  const left = total - done;
  return left === 1
    ? "Tinggal 1 ritual lagi. Pelan-pelan saja, kamu sudah melakukan yang terbaik 🌿"
    : `Sudah ${done} ritual, tinggal ${left} lagi. Nikmati prosesnya 🌱`;
}

/** Penanda ritual "Latihan napas" selesai pada suatu tanggal (disimpan di HP, diset halaman Medical Focus) */
export const breathKey = (date: string) => `amarta_breath_done_${date}`;
