import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import HistoryNotice from "@/components/HistoryNotice";
import { ios } from "@/lib/motion";
import { fetchMoods, saveMood } from "@/lib/history";
import { dateKey, MOODS } from "@/lib/insights";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const MoodCalendarPage = () => {
  const queryClient = useQueryClient();
  const now = new Date();
  const todayKey = dateKey(now);
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [draftMood, setDraftMood] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState("");

  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(400) });
  const byDate = useMemo(() => new Map((moodsQ.data?.data ?? []).map((m) => [m.entry_date, m])), [moodsQ.data]);
  const selected = byDate.get(selectedDate);
  const missing = !!moodsQ.data?.missingTables;

  useEffect(() => {
    setDraftMood(selected?.mood ?? null);
    setDraftNote(selected?.note ?? "");
  }, [selectedDate, selected]);

  const mutation = useMutation({
    mutationFn: () => saveMood(selectedDate, draftMood as number, draftNote),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["moods"] }),
  });

  // Susun grid: mulai Senin
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
    ];
  }, [month]);

  const monthCounts = useMemo(() => {
    const counts = MOODS.map(() => 0);
    for (const c of cells) {
      const e = c && byDate.get(dateKey(c));
      if (e) counts[e.mood] += 1;
    }
    return counts;
  }, [cells, byDate]);

  const shiftMonth = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const isCurrentMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const selectedLabel = new Date(selectedDate + "T00:00:00").toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long",
  });
  const changed = draftMood !== null && (draftMood !== selected?.mood || (draftNote.trim() || null) !== (selected?.note ?? null));

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full px-4 pb-16">
        <PageHeader title="Kalender Mood" subtitle="Catatan perasaan & jurnal harianmu" />
        <HistoryNotice missingTables={missing} />

        {/* Kalender */}
        <div className="liquid-glass-card rounded-[30px] p-5">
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
                  className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center disabled:opacity-30 ${
                    key === todayKey ? "ring-1 ring-[#076653]/50 dark:ring-[#E3EF26]/50" : ""
                  }`}
                >
                  {isSel && <motion.span layoutId="cal-sel" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-2xl" />}
                  <span className="relative z-10 text-[10px] text-muted-foreground leading-none">{c.getDate()}</span>
                  <span className="relative z-10 text-xl leading-tight h-6">{entry ? MOODS[entry.mood].emoji : ""}</span>
                  {entry?.note && <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#076653] dark:bg-[#E3EF26]" />}
                </motion.button>
              );
            })}
          </div>

          <div className="flex justify-around mt-4 pt-4 border-t border-foreground/5">
            {MOODS.map((m, i) => (
              <div key={m.label} className="flex flex-col items-center gap-0.5">
                <span className="text-lg">{m.emoji}</span>
                <span className="text-xs font-semibold text-foreground tabular-nums">{monthCounts[i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Detail hari terpilih */}
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedDate}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={ios.smooth}
            className="liquid-glass-card rounded-[30px] p-5 mt-4"
          >
            <p className="text-sm font-semibold text-foreground capitalize">{selectedLabel}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{selected ? "Ketuk emoji untuk mengubah" : "Belum ada catatan untuk hari ini"}</p>

            <div className="flex justify-around gap-1 mt-4">
              {MOODS.map((m, i) => (
                <motion.button
                  key={m.label}
                  whileTap={{ scale: 0.88 }}
                  transition={ios.snappy}
                  onClick={() => setDraftMood(i)}
                  aria-label={m.label}
                  aria-pressed={draftMood === i}
                  className="relative flex-1 py-2.5 rounded-2xl"
                >
                  {draftMood === i && <motion.span layoutId="cal-mood" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-2xl" />}
                  <span className="relative z-10 text-2xl">{m.emoji}</span>
                </motion.button>
              ))}
            </div>

            <textarea
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Catatan jurnal untuk hari ini…"
              className="liquid-glass w-full rounded-[18px] px-4 py-3 mt-4 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between mt-3">
              <span className="text-[11px] text-muted-foreground">
                {mutation.isError ? <span className="text-red-500">Gagal menyimpan.</span> : mutation.isSuccess && !changed ? "Tersimpan ✓" : ""}
              </span>
              <button
                onClick={() => mutation.mutate()}
                disabled={!changed || missing || mutation.isPending}
                className="liquid-glass-tint px-5 py-2.5 rounded-full text-sm font-semibold text-white disabled:opacity-40 flex items-center gap-2"
              >
                {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin relative z-10" />}
                <span className="relative z-10">Simpan</span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </AppLayout>
  );
};

export default MoodCalendarPage;
