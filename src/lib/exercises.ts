/** Latihan regulasi diri AMARTA: definisi, urutan langkah, dan catatan riwayat (disimpan di HP). */

export type BreathPhase = { label: string; secs: number; scale: number; cue: string };
export type Step = { title: string; desc: string; secs: number; big?: string; region?: [number, number] };

type Base = {
  id: string;
  title: string;
  short: string;
  desc: string;
  benefits: string[];
  theme: { from: string; to: string; accent: string };
};
export type Exercise =
  | (Base & { kind: "breath"; pattern: BreathPhase[]; cycles: number; intro: string })
  | (Base & { kind: "steps" | "scan"; steps: Step[]; intro: string });

export const EXERCISES: Exercise[] = [
  {
    id: "box",
    kind: "breath",
    title: "Pernapasan Kotak",
    short: "Box Breathing",
    desc: "Tarik, tahan, buang, tahan masing-masing 4 detik. Menenangkan detak jantung dan menjernihkan pikiran.",
    benefits: ["Menenangkan", "Fokus"],
    theme: { from: "#2E7D4F", to: "#0C342C", accent: "#E3EF26" },
    intro: "Duduk tegak dengan nyaman. Ikuti lingkaran dan aba-aba di layar.",
    pattern: [
      { label: "Tarik napas", secs: 4, scale: 1, cue: "lewat hidung" },
      { label: "Tahan", secs: 4, scale: 1, cue: "rileks bahumu" },
      { label: "Buang napas", secs: 4, scale: 0.55, cue: "perlahan lewat mulut" },
      { label: "Tahan", secs: 4, scale: 0.55, cue: "tetap tenang" },
    ],
    cycles: 15,
  },
  {
    id: "478",
    kind: "breath",
    title: "Napas 4-7-8",
    short: "Relaksasi & tidur",
    desc: "Tarik 4 detik, tahan 7 detik, buang 8 detik. Membantu meredakan cemas dan bersiap tidur.",
    benefits: ["Tidur", "Redakan cemas"],
    theme: { from: "#2E7D4F", to: "#0C342C", accent: "#E3EF26" },
    intro: "Letakkan ujung lidah di belakang gigi atas. Buang napas lewat mulut dengan suara lembut.",
    pattern: [
      { label: "Tarik napas", secs: 4, scale: 1, cue: "pelan lewat hidung" },
      { label: "Tahan", secs: 7, scale: 1, cue: "biarkan tubuh diam" },
      { label: "Buang napas", secs: 8, scale: 0.5, cue: "panjang lewat mulut" },
    ],
    cycles: 8,
  },
  {
    id: "grounding",
    kind: "steps",
    title: "Grounding 5-4-3-2-1",
    short: "Kembali ke saat ini",
    desc: "Gunakan kelima indramu untuk menarik kesadaran kembali ke sini dan sekarang. Ampuh saat panik atau overthinking.",
    benefits: ["Redakan panik", "Hadir penuh"],
    theme: { from: "#2E7D4F", to: "#0C342C", accent: "#E3EF26" },
    intro: "Tidak perlu terburu-buru. Sebutkan dalam hati atau dengan suara pelan.",
    steps: [
      { big: "5", title: "Hal yang kamu lihat", desc: "Perhatikan sekelilingmu. Sebutkan 5 benda yang bisa kamu lihat, sekecil apa pun.", secs: 40 },
      { big: "4", title: "Hal yang bisa kamu sentuh", desc: "Rasakan teksturnya: bajumu, kursi, lantai di bawah kakimu, udara di kulitmu.", secs: 35 },
      { big: "3", title: "Suara yang kamu dengar", desc: "Dengarkan baik-baik. Suara jauh, suara dekat, bahkan suara napasmu sendiri.", secs: 35 },
      { big: "2", title: "Aroma yang kamu cium", desc: "Hirup perlahan. Kalau tidak tercium apa-apa, ingat 2 aroma yang kamu sukai.", secs: 30 },
      { big: "1", title: "Hal yang kamu rasakan", desc: "Rasakan satu hal: rasa di mulutmu, atau satu perasaan baik tentang dirimu.", secs: 30 },
    ],
  },
  {
    id: "bodyscan",
    kind: "scan",
    title: "Pemindaian Tubuh",
    short: "Body Scan",
    desc: "Bawa perhatian perlahan dari ujung kaki hingga kepala, lepaskan ketegangan di setiap bagian tubuh.",
    benefits: ["Lepas tegang", "Sadar tubuh"],
    theme: { from: "#2E7D4F", to: "#0C342C", accent: "#E3EF26" },
    intro: "Berbaring atau duduk bersandar. Pejamkan mata jika nyaman, dengarkan bunyi lembut saat berpindah bagian.",
    steps: [
      { title: "Telapak & jari kaki", desc: "Rasakan telapak kakimu. Tekuk jari kaki sebentar, lalu lepaskan.", secs: 40, region: [0.9, 1] },
      { title: "Betis & lutut", desc: "Sadari berat kakimu. Biarkan betis dan lutut melemas.", secs: 40, region: [0.68, 0.9] },
      { title: "Paha & pinggul", desc: "Biarkan paha tenggelam ke alas. Lepaskan ketegangan di pinggul.", secs: 40, region: [0.5, 0.68] },
      { title: "Perut", desc: "Rasakan perutmu naik turun mengikuti napas. Tidak perlu diatur.", secs: 40, region: [0.38, 0.5] },
      { title: "Dada & punggung", desc: "Rasakan dada mengembang. Bayangkan punggungmu melebar dan rileks.", secs: 40, region: [0.26, 0.38] },
      { title: "Lengan & tangan", desc: "Biarkan lengan berat dan hangat. Buka genggaman tanganmu.", secs: 40, region: [0.24, 0.6] },
      { title: "Bahu & leher", desc: "Turunkan bahu menjauhi telinga. Gerakkan leher perlahan.", secs: 40, region: [0.16, 0.26] },
      { title: "Wajah & kepala", desc: "Lemaskan rahang, dahi, dan sekitar mata. Seluruh tubuhmu kini tenang.", secs: 45, region: [0, 0.16] },
    ],
  },
];

export function totalSeconds(ex: Exercise): number {
  if (ex.kind === "breath") return ex.pattern.reduce((a, p) => a + p.secs, 0) * ex.cycles;
  return ex.steps.reduce((a, s) => a + s.secs, 0);
}

export const minutesLabel = (ex: Exercise) => `${Math.round(totalSeconds(ex) / 60)} menit`;

/** Posisi saat ini dalam latihan berdasarkan detik yang sudah berjalan */
export function positionAt(ex: Exercise, elapsed: number) {
  if (ex.kind === "breath") {
    const cycleLen = ex.pattern.reduce((a, p) => a + p.secs, 0);
    const cycle = Math.min(Math.floor(elapsed / cycleLen), ex.cycles - 1);
    let t = elapsed - cycle * cycleLen;
    for (let i = 0; i < ex.pattern.length; i++) {
      if (t < ex.pattern[i].secs || i === ex.pattern.length - 1) {
        return { index: i, cycle, remainingInStep: Math.max(0, Math.ceil(ex.pattern[i].secs - t)) };
      }
      t -= ex.pattern[i].secs;
    }
  }
  const steps = ex.kind === "breath" ? [] : ex.steps;
  let t = elapsed;
  for (let i = 0; i < steps.length; i++) {
    if (t < steps[i].secs || i === steps.length - 1) {
      return { index: i, cycle: 0, remainingInStep: Math.max(0, Math.ceil(steps[i].secs - t)) };
    }
    t -= steps[i].secs;
  }
  return { index: 0, cycle: 0, remainingInStep: 0 };
}

/** Detik awal sebuah langkah (untuk tombol "Lanjut" pada latihan bertahap) */
export function stepStart(ex: Exercise, index: number): number {
  if (ex.kind === "breath") return 0;
  return ex.steps.slice(0, index).reduce((a, s) => a + s.secs, 0);
}

// ------------------------------------------------------------------ riwayat latihan (di HP)
const LOG_KEY = "amarta_exercise_log";
export type ExerciseLog = { id: string; at: string; secs: number };

export function readLog(): ExerciseLog[] {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function addLog(entry: ExerciseLog) {
  const log = [...readLog(), entry].slice(-200);
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
}

export function weekSummary(log: ExerciseLog[], now = new Date()) {
  const since = now.getTime() - 7 * 86_400_000;
  const week = log.filter((l) => new Date(l.at).getTime() >= since);
  return { count: week.length, minutes: Math.round(week.reduce((a, l) => a + l.secs, 0) / 60) };
}

/** Rekomendasi sederhana: malam -> 4-7-8, mood cemas/sedih -> grounding, lainnya -> kotak */
export function recommend(hour: number, todayMood: number | null): Exercise {
  if (todayMood === 3) return EXERCISES.find((e) => e.id === "grounding")!;
  if (hour >= 20 || hour < 4) return EXERCISES.find((e) => e.id === "478")!;
  if (todayMood === 2 || todayMood === 4) return EXERCISES.find((e) => e.id === "bodyscan")!;
  return EXERCISES.find((e) => e.id === "box")!;
}
