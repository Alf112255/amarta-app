import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Clock, Flame, Play, Sparkles } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import ExerciseCover from "@/components/exercise/ExerciseCover";
import ExercisePlayer from "@/components/exercise/ExercisePlayer";
import { ios } from "@/lib/motion";
import { fetchMoods } from "@/lib/history";
import { breathKey, dateKey } from "@/lib/insights";
import { EXERCISES, minutesLabel, readLog, recommend, weekSummary, type Exercise } from "@/lib/exercises";

const reasonFor = (ex: Exercise, hour: number, mood: number | null) => {
  if (ex.id === "grounding" && mood === 3) return "Karena kamu merasa cemas hari ini";
  if (ex.id === "478" && (hour >= 20 || hour < 4)) return "Cocok untuk menenangkan diri sebelum tidur";
  if (ex.id === "bodyscan") return "Untuk melepaskan beban yang kamu rasakan hari ini";
  return "Latihan singkat untuk memulai hari dengan tenang";
};

const MedicalFocusPage = () => {
  const [active, setActive] = useState<Exercise | null>(null);
  const [logVersion, setLogVersion] = useState(0);
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });

  const today = dateKey(new Date());
  const hour = new Date().getHours();
  const todayMood = moodsQ.data?.data.find((m) => m.entry_date === today)?.mood ?? null;
  const rec = recommend(hour, todayMood);
  const others = EXERCISES.filter((e) => e.id !== rec.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const week = useMemo(() => weekSummary(readLog()), [logVersion]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const doneToday = useMemo(() => localStorage.getItem(breathKey(today)) === "1", [logVersion, today]);

  const close = () => {
    setActive(null);
    setLogVersion((v) => v + 1);
  };

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto w-full flex flex-col pb-16 px-4 sm:px-8">
        <PageHeader title="Latihan Fokus" subtitle="Napas, grounding, dan relaksasi tubuh" />

        {/* Ringkasan minggu ini */}
        <div className="liquid-glass-card rounded-[24px] px-5 py-4 flex items-center gap-4 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-orange-500/15 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-orange-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {week.count ? `${week.count} latihan minggu ini · ${week.minutes ? `${week.minutes} menit` : "<1 menit"}` : "Belum ada latihan minggu ini"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {doneToday ? "✓ Ritual latihan hari ini sudah selesai" : "Satu latihan singkat sudah cukup untuk hari ini"}
            </p>
          </div>
        </div>

        {/* Rekomendasi */}
        <p className="text-xs font-semibold text-muted-foreground px-1 mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#076653] dark:text-[#E3EF26]" /> Rekomendasi untukmu
        </p>
        <motion.button
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ios.smooth}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActive(rec)}
          className="relative w-full text-left rounded-[32px] overflow-hidden shadow-[0_24px_48px_-20px_rgba(0,0,0,0.45)] ring-1 ring-white/20"
        >
          <div className="aspect-[16/11] sm:aspect-[16/8]">
            <ExerciseCover exercise={rec} />
          </div>
          <div className="text-legible absolute inset-x-0 bottom-0 p-5 pt-16 bg-gradient-to-t from-black/75 via-black/40 to-transparent text-white">
            <p className="text-[11px] font-semibold opacity-85">{reasonFor(rec, hour, todayMood)}</p>
            <h2 className="text-2xl font-bold tracking-tight mt-0.5">{rec.title}</h2>
            <div className="flex items-center justify-between mt-3 gap-3">
              <div className="flex flex-wrap gap-1.5">
                <span className="liquid-glass rounded-full px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 [--lg-bg:rgba(255,255,255,0.15)] [--lg-bg-2:rgba(255,255,255,0.05)]">
                  <Clock className="w-3 h-3 relative z-10" /><span className="relative z-10">{minutesLabel(rec)}</span>
                </span>
                {rec.benefits.map((b) => (
                  <span key={b} className="liquid-glass rounded-full px-2.5 py-1 text-[11px] font-semibold [--lg-bg:rgba(255,255,255,0.15)] [--lg-bg-2:rgba(255,255,255,0.05)]">
                    <span className="relative z-10">{b}</span>
                  </span>
                ))}
              </div>
              <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 text-[#0C342C]" style={{ background: rec.theme.accent }}>
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </div>
          </div>
        </motion.button>

        {/* Semua latihan */}
        <h3 className="text-lg font-bold tracking-tight text-foreground px-1 mt-7 mb-3">Latihan lainnya</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {others.map((ex, i) => (
            <motion.button
              key={ex.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ios.smooth, delay: 0.05 + i * 0.05 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setActive(ex)}
              className="liquid-glass-card rounded-[26px] p-2.5 flex items-center gap-3.5 text-left"
            >
              <div className="w-28 h-24 rounded-[20px] overflow-hidden shrink-0 ring-1 ring-black/5">
                <ExerciseCover exercise={ex} />
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <p className="font-semibold text-foreground leading-tight">{ex.title}</p>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2 leading-snug">{ex.desc}</p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {minutesLabel(ex)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">·</span>
                  <span className="text-[10px] font-semibold text-[#076653] dark:text-[#E3EF26]">{ex.benefits[0]}</span>
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        <p className="text-[11px] text-muted-foreground text-center px-6 pt-6 leading-relaxed">
          Latihan ini membantu menenangkan diri, bukan pengganti perawatan medis. Hentikan jika merasa pusing.
        </p>
      </div>

      {/* Dirender ke <body> agar posisi layar penuh tidak terpengaruh animasi halaman */}
      {createPortal(
        <AnimatePresence>{active && <ExercisePlayer key={active.id} exercise={active} onClose={close} />}</AnimatePresence>,
        document.body,
      )}
    </AppLayout>
  );
};

export default MedicalFocusPage;
