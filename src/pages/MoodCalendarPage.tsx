import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { BookOpen, ChevronLeft, ChevronRight, Heart, Loader2, Shuffle, Sparkles } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import HistoryNotice from "@/components/HistoryNotice";
import { ios } from "@/lib/motion";
import { fetchMoods, saveMood } from "@/lib/history";
import { useAlert } from "@/components/AlertPanel";
import { dateKey, MOODS, type MoodRecord } from "@/lib/insights";
import { dailyPrompt, TAG_EMOJI, TAG_GROUPS } from "@/lib/journal";
import { GlassMood } from "@/components/GlassIcon";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MOOD_TINT = ["bg-lime-400/25", "bg-slate-400/20", "bg-sky-500/20", "bg-violet-500/20", "bg-orange-500/20"];

const formatDay = (key: string, opts: Intl.DateTimeFormatOptions) => new Date(key + "T00:00:00").toLocaleDateString("id-ID", opts);

// ------------------------------------------------------------------ editor jurnal
const JournalEditor = ({ date, entry, disabled }: { date: string; entry?: MoodRecord; disabled: boolean }) => {
  const queryClient = useQueryClient();
  const [mood, setMood] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [promptShift, setPromptShift] = useState(0);

  useEffect(() => {
    setMood(entry?.mood ?? null);
    setNote(entry?.note ?? "");
    setGratitude(entry?.gratitude ?? "");
    setTags(entry?.tags ?? []);
    setPromptShift(0);
  }, [date, entry]);

  const prompt = dailyPrompt(date, promptShift);
  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const changed =
    mood !== null &&
    (mood !== entry?.mood ||
      (note.trim() || null) !== (entry?.note ?? null) ||
      (gratitude.trim() || null) !== (entry?.gratitude ?? null) ||
      [...tags].sort().join() !== [...(entry?.tags ?? [])].sort().join());

  const { notify } = useAlert();
  const mutation = useMutation({
    mutationFn: () => saveMood(date, mood as number, note, { tags, gratitude }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["moods"] });
      notify({ title: "Jurnal tersimpan", message: "Terima kasih sudah meluangkan waktu untuk dirimu." });
    },
    onError: () =>
      notify({ title: "Gagal menyimpan jurnal", message: "Periksa koneksi lalu coba lagi.", tone: "error" }),
  });

  return (
    <div className="liquid-glass-card rounded-[30px] p-5 mt-4">
      <p className="text-sm font-semibold text-foreground capitalize">{formatDay(date, { weekday: "long", day: "numeric", month: "long" })}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{entry ? "Jurnalmu hari ini — ketuk untuk mengubah" : "Bagaimana harimu?"}</p>

      {/* Mood */}
      <div className="flex justify-around gap-1 mt-4">
        {MOODS.map((m, i) => (
          <motion.button
            key={m.label}
            whileTap={{ scale: 0.88 }}
            transition={ios.snappy}
            onClick={() => setMood(i)}
            aria-label={m.label}
            aria-pressed={mood === i}
            className="relative flex-1 py-2 rounded-2xl flex flex-col items-center gap-0.5"
          >
            {mood === i && <motion.span layoutId="cal-mood" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-2xl" />}
            <span className="relative z-10 flex"><GlassMood mood={i} size={28} /></span>
            <span className={`relative z-10 text-[10px] ${mood === i ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{m.label}</span>
          </motion.button>
        ))}
      </div>

      {/* Pertanyaan pemantik */}
      <div className="mt-5 rounded-[22px] p-4 bg-gradient-to-br from-[#076653] to-[#0C342C] text-white relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#E3EF26] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Pertanyaan hari ini
          </span>
          <motion.button
            whileTap={{ scale: 0.85, rotate: 180 }}
            transition={ios.snappy}
            onClick={() => setPromptShift((s) => s + 1)}
            aria-label="Ganti pertanyaan"
            className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </motion.button>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={prompt}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={ios.snappy}
            className="text-[15px] font-semibold leading-snug mt-2"
          >
            {prompt}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Cerita */}
      <div className="relative mt-3">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Tulis apa saja yang ada di pikiranmu…"
          className="liquid-glass w-full rounded-[18px] px-4 py-3 pb-6 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:outline-none resize-none"
        />
        <span className="absolute right-4 bottom-3 text-[10px] text-muted-foreground tabular-nums">{note.length}/1000</span>
      </div>

      {/* Syukur */}
      <div className="liquid-glass rounded-[18px] px-4 py-3 mt-3 flex items-start gap-2.5">
        <Heart className="w-4 h-4 text-rose-400 mt-0.5 shrink-0 relative z-10" />
        <div className="flex-1 relative z-10">
          <p className="text-[11px] font-semibold text-muted-foreground">Hari ini aku bersyukur atas…</p>
          <input
            value={gratitude}
            onChange={(e) => setGratitude(e.target.value)}
            maxLength={500}
            placeholder="mis. teh hangat pagi tadi"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none mt-0.5"
          />
        </div>
      </div>

      {/* Label */}
      <div className="mt-4 space-y-3">
        {TAG_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">{g.title}</p>
            <div className="flex flex-wrap gap-1.5">
              {g.tags.map((t) => {
                const on = tags.includes(t.label);
                return (
                  <motion.button
                    key={t.label}
                    whileTap={{ scale: 0.92 }}
                    transition={ios.snappy}
                    onClick={() => toggleTag(t.label)}
                    aria-pressed={on}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      on ? "bg-[#076653] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]" : "liquid-glass text-foreground"
                    }`}
                  >
                    <span className="relative z-10">{t.emoji} {t.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mt-5 gap-3">
        <span className="text-[11px] text-muted-foreground">
          {mutation.isError ? (
            <span className="text-red-500">{mutation.error instanceof Error ? mutation.error.message : "Gagal menyimpan."}</span>
          ) : mood === null ? (
            "Pilih mood dulu untuk menyimpan"
          ) : mutation.isSuccess && !changed ? (
            "Tersimpan ✓"
          ) : (
            ""
          )}
        </span>
        <button
          onClick={() => mutation.mutate()}
          disabled={!changed || disabled || mutation.isPending}
          className="liquid-glass-tint px-5 py-2.5 rounded-full text-sm font-semibold text-white disabled:opacity-40 flex items-center gap-2 shrink-0"
        >
          {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin relative z-10" />}
          <span className="relative z-10">Simpan jurnal</span>
        </button>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ linimasa
const JournalTimeline = ({ entries, onPick }: { entries: MoodRecord[]; onPick: (d: string) => void }) => {
  const written = entries.filter((e) => e.note || e.gratitude || (e.tags && e.tags.length));
  if (!written.length) return null;
  return (
    <div className="mt-6">
      <h3 className="text-lg font-bold tracking-tight text-foreground px-1 mb-3 flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" /> Linimasa jurnal
      </h3>
      <div className="relative pl-5">
        <span className="absolute left-[7px] top-2 bottom-2 w-px bg-foreground/10" />
        <div className="space-y-3">
          {written.map((e, i) => (
            <motion.button
              key={e.entry_date}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ ...ios.smooth, delay: Math.min(i, 5) * 0.04 }}
              onClick={() => onPick(e.entry_date)}
              className="relative w-full text-left"
            >
              <span className={`absolute -left-5 top-4 w-3.5 h-3.5 rounded-full ring-4 ring-background ${MOOD_TINT[e.mood]} border border-foreground/10`} />
              <div className="liquid-glass-card rounded-[22px] p-4">
                <div className="flex items-center gap-2.5">
                  <GlassMood mood={e.mood} size={28} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground capitalize">{formatDay(e.entry_date, { weekday: "long", day: "numeric", month: "short" })}</p>
                    <p className="text-[11px] text-muted-foreground">{MOODS[e.mood].label}</p>
                  </div>
                </div>
                {e.tags && e.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {e.tags.map((t) => (
                      <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-foreground/5 text-muted-foreground">
                        {TAG_EMOJI[t] ?? "•"} {t}
                      </span>
                    ))}
                  </div>
                )}
                {e.gratitude && (
                  <p className="text-xs text-foreground mt-2.5 flex gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-px" /> {e.gratitude}
                  </p>
                )}
                {e.note && <p className="text-xs text-muted-foreground leading-relaxed mt-2 line-clamp-3">{e.note}</p>}
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ halaman
const MoodCalendarPage = () => {
  const [params] = useSearchParams();
  const now = new Date();
  const todayKey = dateKey(now);
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = params.get("date");
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayKey ? d : todayKey;
  });

  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(400) });
  const byDate = useMemo(() => new Map((moodsQ.data?.data ?? []).map((m) => [m.entry_date, m])), [moodsQ.data]);
  const missing = !!moodsQ.data?.missingTables;

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
    ];
  }, [month]);

  const monthEntries = useMemo(
    () => cells.filter((c): c is Date => !!c).map((c) => byDate.get(dateKey(c))).filter((e): e is MoodRecord => !!e).reverse(),
    [cells, byDate],
  );
  const monthCounts = MOODS.map((_, i) => monthEntries.filter((e) => e.mood === i).length);

  const shiftMonth = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const isCurrentMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const pick = (d: string) => {
    setSelectedDate(d);
    document.getElementById("journal-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <AppLayout>
      <div className="max-w-2xl lg:max-w-6xl mx-auto w-full px-4 lg:px-8 pb-16">
        <PageHeader title="Jurnal & Mood" subtitle="Catat perasaan, rasa syukur, dan ceritamu" />
        <HistoryNotice missingTables={missing} />

        {/* HP: bertumpuk. Desktop: kalender di kiri, editor jurnal di kanan */}
        <div className="lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-6 lg:items-start">
        {/* Kalender */}
        <div className="liquid-glass-card rounded-[30px] p-5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya" className="liquid-glass w-9 h-9 rounded-full flex items-center justify-center text-foreground">
              <ChevronLeft className="w-4 h-4 relative z-10" />
            </button>
            <p className="font-semibold text-foreground">{MONTHS[month.getMonth()]} {month.getFullYear()}</p>
            <button
              onClick={() => shiftMonth(1)}
              disabled={isCurrentMonth}
              aria-label="Bulan berikutnya"
              className="liquid-glass w-9 h-9 rounded-full flex items-center justify-center text-foreground disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4 relative z-10" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((d) => (
              <span key={d} className="text-center text-[10px] font-semibold text-muted-foreground py-1">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((c, i) => {
              if (!c) return <span key={`e${i}`} />;
              const key = dateKey(c);
              const entry = byDate.get(key);
              const future = key > todayKey;
              const isSel = key === selectedDate;
              return (
                <motion.button
                  key={key}
                  whileTap={future ? undefined : { scale: 0.9 }}
                  transition={ios.snappy}
                  disabled={future}
                  onClick={() => setSelectedDate(key)}
                  aria-label={`${c.getDate()} ${MONTHS[c.getMonth()]}${entry ? `, ${MOODS[entry.mood].label}` : ""}`}
                  className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center disabled:opacity-30 ${
                    entry ? MOOD_TINT[entry.mood] : ""
                  } ${key === todayKey ? "ring-1 ring-[#076653]/50 dark:ring-[#E3EF26]/50" : ""}`}
                >
                  {isSel && <motion.span layoutId="cal-sel" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-2xl" />}
                  <span className="relative z-10 text-[10px] text-muted-foreground leading-none">{c.getDate()}</span>
                  <span className="relative z-10 h-6 flex items-center">{entry ? <GlassMood mood={entry.mood} size={22} /> : null}</span>
                  {(entry?.note || entry?.gratitude) && <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#076653] dark:bg-[#E3EF26]" />}
                </motion.button>
              );
            })}
          </div>

          <div className="flex justify-around mt-4 pt-4 border-t border-foreground/5">
            {MOODS.map((m, i) => (
              <div key={m.label} className="flex flex-col items-center gap-0.5">
                <GlassMood mood={i} size={22} />
                <span className="text-xs font-semibold text-foreground tabular-nums">{monthCounts[i]}</span>
              </div>
            ))}
          </div>
        </div>

        <div id="journal-editor" className="scroll-mt-4 lg:[&>div]:mt-0">
          <JournalEditor date={selectedDate} entry={byDate.get(selectedDate)} disabled={missing} />
        </div>
        </div>

        <JournalTimeline entries={monthEntries} onPick={pick} />
      </div>
    </AppLayout>
  );
};

export default MoodCalendarPage;
