/** Isi jurnal AMARTA: pertanyaan pemantik harian & label aktivitas. */

export const JOURNAL_PROMPTS = [
  "Apa satu hal kecil yang bikin kamu tersenyum hari ini?",
  "Apa yang paling menguras energimu hari ini, dan apa yang mengisinya kembali?",
  "Perasaan apa yang paling sering muncul hari ini? Coba terima tanpa menghakimi.",
  "Hal apa yang ada di luar kendalimu hari ini, dan bisakah kamu melepaskannya?",
  "Siapa yang membuat harimu terasa lebih ringan?",
  "Kalau hari ini sebuah cuaca, cuaca apa itu, dan kenapa?",
  "Apa satu hal yang ingin kamu katakan pada dirimu sendiri malam ini?",
  "Momen apa hari ini yang ingin kamu ingat?",
  "Apa yang sudah kamu lakukan dengan baik hari ini, sekecil apa pun?",
  "Apa yang sedang kamu khawatirkan? Tulis saja, biar pikiranmu sedikit lega.",
  "Bagaimana tubuhmu terasa hari ini? Apa yang ia butuhkan?",
  "Apa satu hal yang bisa kamu syukuri dari hari yang berat ini?",
  "Kalau sahabatmu mengalami harimu, apa yang akan kamu katakan padanya?",
  "Apa yang ingin kamu lakukan sedikit berbeda besok?",
] as const;

/** Pertanyaan pemantik untuk tanggal tertentu; `shift` untuk tombol "ganti pertanyaan". */
export function dailyPrompt(dateKey: string, shift = 0): string {
  const seed = dateKey.split("-").reduce((acc, part) => acc * 31 + Number(part), 7);
  const n = JOURNAL_PROMPTS.length;
  return JOURNAL_PROMPTS[(((seed + shift) % n) + n) % n];
}

export const TAG_GROUPS: { title: string; tags: { label: string; emoji: string }[] }[] = [
  {
    title: "Aktivitas",
    tags: [
      { label: "Kerja/Kuliah", emoji: "💼" },
      { label: "Olahraga", emoji: "🏃" },
      { label: "Istirahat", emoji: "🛋️" },
      { label: "Hobi", emoji: "🎨" },
      { label: "Ibadah", emoji: "🤲" },
      { label: "Jalan-jalan", emoji: "🌳" },
    ],
  },
  {
    title: "Bersama",
    tags: [
      { label: "Keluarga", emoji: "👨‍👩‍👧" },
      { label: "Teman", emoji: "🧑‍🤝‍🧑" },
      { label: "Pasangan", emoji: "💞" },
      { label: "Sendiri", emoji: "🧘" },
    ],
  },
  {
    title: "Kondisi",
    tags: [
      { label: "Tidur nyenyak", emoji: "😴" },
      { label: "Kurang tidur", emoji: "🥱" },
      { label: "Lelah", emoji: "🔋" },
      { label: "Sakit", emoji: "🤒" },
      { label: "Produktif", emoji: "✅" },
      { label: "Banyak pikiran", emoji: "💭" },
    ],
  },
];

export const TAG_EMOJI: Record<string, string> = Object.fromEntries(
  TAG_GROUPS.flatMap((g) => g.tags.map((t) => [t.label, t.emoji])),
);
