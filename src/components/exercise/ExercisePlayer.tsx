import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import ExerciseCover, { BodyShape } from "@/components/exercise/ExerciseCover";
import { ios } from "@/lib/motion";
import { breathKey, dateKey } from "@/lib/insights";
import { addLog, positionAt, stepStart, totalSeconds, type Exercise } from "@/lib/exercises";

// ------------------------------------------------------------------ bunyi lembut (Web Audio, tanpa file)
let audioCtx: AudioContext | null = null;
function tone(freq: number, dur = 0.25, delay = 0, gain = 0.06) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = audioCtx ?? new Ctx();
    const t = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  } catch {
    /* audio tidak tersedia */
  }
}
const cue = () => {
  tone(587, 0.35);
  navigator.vibrate?.(12);
};
const chime = () => {
  tone(523, 0.6, 0);
  tone(659, 0.6, 0.18);
  tone(784, 0.9, 0.36);
  navigator.vibrate?.([20, 60, 20]);
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

type Stage = "intro" | "running" | "done";

const ExercisePlayer = ({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) => {
  const total = totalSeconds(exercise);
  const [stage, setStage] = useState<Stage>("intro");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [doneSecs, setDoneSecs] = useState(0);
  const base = useRef(0); // detik terkumpul sebelum jeda terakhir
  const startedAt = useRef(0);
  const lastIndex = useRef(-1);

  const pos = positionAt(exercise, Math.min(elapsed, total - 0.001));
  const { theme } = exercise;

  // Kunci scroll halaman di belakang selama pemutar terbuka
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const finish = useCallback(() => {
    // Termasuk bagian yang sedang berjalan jika diakhiri lebih awal
    const done = Math.min(total, base.current + (running ? (performance.now() - startedAt.current) / 1000 : 0));
    setDoneSecs(done);
    setRunning(false);
    setStage("done");
    chime();
    addLog({ id: exercise.id, at: new Date().toISOString(), secs: Math.round(done) });
    localStorage.setItem(breathKey(dateKey(new Date())), "1");
  }, [exercise.id, total, running]);

  // Jam latihan: dihitung dari waktu nyata agar akurat walau tab sempat lambat
  useEffect(() => {
    if (!running) return;
    startedAt.current = performance.now();
    const id = window.setInterval(() => {
      const now = base.current + (performance.now() - startedAt.current) / 1000;
      if (now >= total) {
        base.current = total;
        setElapsed(total);
        window.clearInterval(id);
        finish();
        return;
      }
      setElapsed(now);
    }, 100);
    return () => {
      base.current += (performance.now() - startedAt.current) / 1000;
      window.clearInterval(id);
    };
  }, [running, total, finish]);

  // Bunyi & getar saat aba-aba / langkah berganti
  useEffect(() => {
    if (stage !== "running") return;
    const key = pos.cycle * 100 + pos.index;
    if (key !== lastIndex.current) {
      if (lastIndex.current !== -1) cue();
      lastIndex.current = key;
    }
  }, [pos.index, pos.cycle, stage]);

  const start = () => {
    base.current = 0;
    lastIndex.current = -1;
    setElapsed(0);
    setStage("running");
    setRunning(true);
    tone(440, 0.3, 0, 0.04); // membuka audio pada ketukan pengguna (wajib di iOS)
  };
  const jumpTo = (secs: number) => {
    base.current = secs;
    startedAt.current = performance.now();
    setElapsed(secs);
  };
  const nextStep = () => {
    if (exercise.kind === "breath") return;
    if (pos.index >= exercise.steps.length - 1) {
      base.current = total;
      setElapsed(total);
      finish();
    } else jumpTo(stepStart(exercise, pos.index + 1));
  };

  return (
    <motion.div
      role="dialog"
      aria-label={exercise.title}
      initial={{ opacity: 0, y: 60 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 60 }}
      transition={ios.sheet}
      className="fixed inset-0 z-[10002] flex flex-col text-white overflow-hidden"
      style={{ background: `linear-gradient(160deg, ${theme.from}, ${theme.to})` }}
    >
      <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full opacity-25 pointer-events-none" style={{ background: `radial-gradient(circle, ${theme.accent}, transparent 65%)` }} />

      {/* Bilah atas */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-12 pb-2">
        <motion.button whileTap={{ scale: 0.86 }} transition={ios.snappy} onClick={onClose} aria-label="Tutup" className="liquid-glass w-11 h-11 rounded-full flex items-center justify-center [--lg-bg:rgba(255,255,255,0.12)] [--lg-bg-2:rgba(255,255,255,0.04)]">
          <X className="w-5 h-5 relative z-10" />
        </motion.button>
        <div className="text-center">
          <p className="text-sm font-semibold">{exercise.title}</p>
          <p className="text-[11px] opacity-70">{exercise.short}</p>
        </div>
        <span className="w-11 text-right text-xs font-semibold tabular-nums opacity-80">{stage === "running" ? fmt(total - elapsed) : ""}</span>
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 min-h-0">
        <AnimatePresence mode="wait">
          {stage === "intro" && (
            <motion.div key="intro" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={ios.smooth} className="w-full max-w-sm text-center">
              <div className="rounded-[30px] overflow-hidden aspect-[16/10] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/20">
                <ExerciseCover exercise={exercise} />
              </div>
              <h2 className="text-2xl font-bold tracking-tight mt-7">{exercise.title}</h2>
              <p className="text-sm opacity-80 mt-2 leading-relaxed">{exercise.desc}</p>
              <p className="text-xs opacity-70 mt-4 leading-relaxed liquid-glass rounded-2xl px-4 py-3 [--lg-bg:rgba(255,255,255,0.1)] [--lg-bg-2:rgba(255,255,255,0.03)]">
                <span className="relative z-10">💡 {exercise.intro}</span>
              </p>
            </motion.div>
          )}

          {stage === "running" && exercise.kind === "breath" && (
            <motion.div key="breath" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center w-full">
              <div className="relative w-72 h-72 flex items-center justify-center">
                {[1.12, 1.26].map((s, i) => (
                  <motion.div
                    key={i}
                    className="absolute inset-6 rounded-full border border-white/20"
                    animate={{ scale: exercise.pattern[pos.index].scale * s, opacity: running ? 0.9 - i * 0.35 : 0.3 }}
                    transition={{ duration: exercise.pattern[pos.index].secs, ease: "easeInOut" }}
                  />
                ))}
                <motion.div
                  className="absolute inset-6 rounded-full"
                  style={{ background: `radial-gradient(circle at 35% 30%, ${theme.accent}, ${theme.accent}55 55%, transparent 75%)` }}
                  animate={{ scale: running ? exercise.pattern[pos.index].scale : 0.75 }}
                  transition={{ duration: exercise.pattern[pos.index].secs, ease: "easeInOut" }}
                />
                <div className="relative text-center">
                  <AnimatePresence mode="wait">
                    <motion.p key={`${pos.cycle}-${pos.index}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={ios.snappy} className="text-2xl font-bold drop-shadow">
                      {running ? exercise.pattern[pos.index].label : "Dijeda"}
                    </motion.p>
                  </AnimatePresence>
                  <p className="text-5xl font-bold tabular-nums mt-1 drop-shadow">{pos.remainingInStep}</p>
                  <p className="text-xs opacity-80 mt-1">{exercise.pattern[pos.index].cue}</p>
                </div>
              </div>
              <div className="flex gap-2 mt-6">
                {exercise.pattern.map((p, i) => (
                  <span key={i} className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${i === pos.index ? "text-[#0C342C]" : "bg-white/10 text-white/70"}`} style={i === pos.index ? { background: theme.accent } : undefined}>
                    {p.label.split(" ")[0]} {p.secs}
                  </span>
                ))}
              </div>
              <p className="text-xs opacity-70 mt-3">Putaran {pos.cycle + 1} dari {exercise.cycles}</p>
            </motion.div>
          )}

          {stage === "running" && exercise.kind !== "breath" && (
            <motion.div key={`step-${pos.index}`} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={ios.smooth} className="w-full max-w-sm flex flex-col items-center text-center">
              {exercise.kind === "steps" ? (
                <div className="w-40 h-40 rounded-full flex items-center justify-center text-7xl font-black text-[#7A3412] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)]" style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${theme.accent})` }}>
                  {exercise.steps[pos.index].big}
                </div>
              ) : (
                <BodyScanFigure region={exercise.steps[pos.index].region ?? [0, 1]} accent={theme.accent} />
              )}
              <p className="text-[11px] font-semibold uppercase tracking-widest opacity-70 mt-6">Langkah {pos.index + 1} dari {exercise.steps.length}</p>
              <h2 className="text-2xl font-bold tracking-tight mt-1">{exercise.steps[pos.index].title}</h2>
              <p className="text-sm opacity-85 mt-2 leading-relaxed">{exercise.steps[pos.index].desc}</p>
              <div className="flex gap-1.5 mt-5">
                {exercise.steps.map((_, i) => (
                  <span key={i} className="h-1.5 rounded-full transition-all duration-500" style={{ width: i === pos.index ? 22 : 8, background: i <= pos.index ? theme.accent : "rgba(255,255,255,0.25)" }} />
                ))}
              </div>
              <button onClick={nextStep} className="mt-5 text-sm font-semibold flex items-center gap-1 opacity-90">
                {pos.index >= exercise.steps.length - 1 ? "Selesai" : "Lanjut"} <ChevronRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {stage === "done" && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={ios.bouncy} className="text-center max-w-xs">
              <motion.div initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ ...ios.bouncy, delay: 0.1 }} className="w-24 h-24 rounded-full mx-auto flex items-center justify-center" style={{ background: theme.accent }}>
                <CheckCircle2 className="w-12 h-12 text-[#0C342C]" />
              </motion.div>
              <h2 className="text-3xl font-bold tracking-tight mt-6">Latihan selesai</h2>
              <p className="text-sm opacity-85 mt-2 leading-relaxed">Terima kasih sudah meluangkan {doneSecs < 60 ? "waktu sejenak" : `${Math.round(doneSecs / 60)} menit`} untuk dirimu sendiri. Rasakan tubuhmu sekarang 🌿</p>
              <p className="text-xs opacity-70 mt-4">✓ Tercatat di ritual hari ini</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Kontrol bawah */}
      <div className="relative z-10 px-6 pb-10 pt-4">
        {stage === "running" && (
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden mb-6">
            <div className="h-full rounded-full transition-[width] duration-200 ease-linear" style={{ width: `${(elapsed / total) * 100}%`, background: theme.accent }} />
          </div>
        )}
        <div className="flex items-center justify-center gap-6">
          {stage === "intro" && (
            <motion.button whileTap={{ scale: 0.94 }} transition={ios.snappy} onClick={start} className="w-full max-w-sm py-4 rounded-full text-base font-bold text-[#0C342C] shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)]" style={{ background: theme.accent }}>
              Mulai · {Math.round(total / 60)} menit
            </motion.button>
          )}
          {stage === "running" && (
            <>
              <ControlBtn label="Ulangi" onClick={() => jumpTo(0)}><RotateCcw className="w-5 h-5" /></ControlBtn>
              <motion.button whileTap={{ scale: 0.9 }} transition={ios.bouncy} onClick={() => setRunning((r) => !r)} aria-label={running ? "Jeda" : "Lanjutkan"} className="w-20 h-20 rounded-full flex items-center justify-center text-[#0C342C] shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)]" style={{ background: theme.accent }}>
                {running ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
              </motion.button>
              <ControlBtn label="Akhiri" onClick={finish}><CheckCircle2 className="w-5 h-5" /></ControlBtn>
            </>
          )}
          {stage === "done" && (
            <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
              <button onClick={start} className="liquid-glass py-3.5 rounded-full text-sm font-semibold [--lg-bg:rgba(255,255,255,0.12)] [--lg-bg-2:rgba(255,255,255,0.04)]">
                <span className="relative z-10">Ulangi</span>
              </button>
              <button onClick={onClose} className="py-3.5 rounded-full text-sm font-bold text-[#0C342C]" style={{ background: theme.accent }}>
                Selesai
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

const ControlBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-1.5">
    <motion.button whileTap={{ scale: 0.88 }} transition={ios.bouncy} onClick={onClick} aria-label={label} className="liquid-glass w-14 h-14 rounded-full flex items-center justify-center [--lg-bg:rgba(255,255,255,0.12)] [--lg-bg-2:rgba(255,255,255,0.04)]">
      <span className="relative z-10">{children}</span>
    </motion.button>
    <span className="text-[11px] opacity-75">{label}</span>
  </div>
);

/** Siluet tubuh dengan bagian aktif yang disorot (untuk Body Scan) */
const BodyScanFigure = ({ region, accent }: { region: [number, number]; accent: string }) => {
  const top = 25 + region[0] * 157;
  const height = (region[1] - region[0]) * 157;
  return (
    <svg viewBox="100 18 120 172" className="h-56 w-auto drop-shadow-[0_20px_40px_rgba(0,0,0,0.35)]">
      <defs>
        <clipPath id="scan-body"><BodyShape /></clipPath>
        <linearGradient id="scan-band" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.2" />
          <stop offset="50%" stopColor={accent} stopOpacity="1" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <g fill="white" fillOpacity="0.22"><BodyShape /></g>
      <g clipPath="url(#scan-body)">
        <motion.rect x="100" width="120" fill="url(#scan-band)" initial={false} animate={{ y: top, height }} transition={ios.smooth} />
      </g>
    </svg>
  );
};

export default ExercisePlayer;
