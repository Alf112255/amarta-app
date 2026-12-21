import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Check, ChevronRight, Loader2 } from "lucide-react";
import { ios } from "@/lib/motion";
import { fetchMoods, saveMood } from "@/lib/history";
import { dateKey, MOODS } from "@/lib/insights";
import { GlassMood } from "@/components/GlassIcon";
import { morphStyle, withViewTransition } from "@/lib/viewTransition";

/** Kartu "Apa perasaanmu?" di Dashboard: pilih mood hari ini + catatan jurnal singkat, tersimpan ke Supabase. */
const MoodCheckIn = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = dateKey(new Date());
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });
  const todayEntry = moodsQ.data?.data.find((m) => m.entry_date === today);

  const [selected, setSelected] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);

  // Isi dari data tersimpan saat pertama dimuat
  useEffect(() => {
    if (todayEntry) {
      setSelected(todayEntry.mood);
      setNote(todayEntry.note ?? "");
    }
  }, [todayEntry]);

  const mutation = useMutation({
    mutationFn: ({ mood, text }: { mood: number; text: string }) => saveMood(today, mood, text),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["moods"] }),
  });

  const missing = moodsQ.data?.missingTables;
  const pick = (i: number) => {
    setSelected(i);
    setNoteOpen(true);
    if (!missing) mutation.mutate({ mood: i, text: note });
  };
  const saveNote = () => {
    if (selected === null || missing) return;
    mutation.mutate({ mood: selected, text: note }, { onSuccess: () => setNoteOpen(false) });
  };

  return (
    <div id="mood-checkin" className="liquid-glass-card p-5 rounded-[30px] scroll-mt-6">
      <div className="flex items-center justify-between mb-4 px-1 text-left">
        <p className="text-[15px] font-semibold text-foreground">Apa perasaanmu?</p>
        <AnimatePresence mode="wait">
          {mutation.isPending ? (
            <motion.span key="saving" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Menyimpan
            </motion.span>
          ) : selected !== null ? (
            <motion.span
              key={selected}
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.9 }}
              transition={ios.snappy}
              className="text-[11px] font-semibold text-[#076653] dark:text-[#E3EF26] bg-[#076653]/10 dark:bg-white/10 px-3 py-1 rounded-full flex items-center gap-1"
            >
              {!missing && mutation.isSuccess && <Check className="w-3 h-3" />}
              {MOODS[selected].label}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-around gap-1">
        {MOODS.map((m, i) => (
          <motion.button
            key={m.label}
            whileTap={{ scale: 0.88 }}
            transition={ios.snappy}
            onClick={() => pick(i)}
            aria-label={m.label}
            aria-pressed={selected === i}
            className="relative flex-1 flex flex-col items-center justify-center py-3 rounded-[20px]"
          >
            {selected === i && <motion.div layoutId="mood-pill" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-[20px]" />}
            <motion.span animate={{ scale: selected === i ? 1.12 : selected === null ? 1 : 0.9, opacity: selected === null || selected === i ? 1 : 0.7 }} transition={ios.bouncy} className="z-10 relative flex">
              <GlassMood mood={i} size={46} />
            </motion.span>
          </motion.button>
        ))}
      </div>

      {/* Catatan jurnal singkat */}
      <AnimatePresence initial={false}>
        {selected !== null && noteOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={ios.smooth}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                rows={2}
                placeholder="Tulis catatan singkat tentang harimu (opsional)…"
                className="liquid-glass w-full rounded-[18px] px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none resize-none"
              />
              <div className="flex justify-end items-center gap-2 mt-2">
                <button
                  onClick={() => navigate(`/mood?date=${today}`)}
                  className="mr-auto px-1 py-2 text-xs font-semibold text-[#076653] dark:text-[#E3EF26]"
                >
                  Jurnal lengkap →
                </button>
                <button onClick={() => setNoteOpen(false)} className="px-4 py-2 rounded-full text-xs font-semibold text-muted-foreground">
                  Nanti
                </button>
                <button
                  onClick={saveNote}
                  disabled={missing || mutation.isPending}
                  className="liquid-glass-tint px-4 py-2 rounded-full text-xs font-semibold text-white disabled:opacity-50"
                >
                  <span className="relative z-10">Simpan catatan</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {mutation.isError && <p className="text-[11px] text-red-500 mt-3 px-1">Gagal menyimpan. Periksa koneksi lalu coba lagi.</p>}
      {missing && <p className="text-[11px] text-muted-foreground mt-3 px-1">Penyimpanan mood belum diaktifkan.</p>}

      <button
        onClick={() => withViewTransition(() => navigate("/mood"))}
        style={morphStyle("/mood")}
        className="mt-3 w-full flex items-center justify-between px-1 pt-3 border-t border-foreground/5 text-xs font-semibold text-[#076653] dark:text-[#E3EF26]"
      >
        <span className="flex items-center gap-1.5"><CalendarDays className="w-4 h-4" /> Jurnal & kalender mood</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

export default MoodCheckIn;
