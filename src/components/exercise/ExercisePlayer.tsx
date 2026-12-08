import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, ChevronRight, Pause, Play, RefreshCw, Square, X } from "lucide-react";
import meadow from "@/assets/exercise/meadow.webp";
import ExerciseCover, { BodyFigure } from "@/components/exercise/ExerciseCover";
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
const LIME = "#E3EF26";
const glass = "liquid-glass [--lg-bg:rgba(255,255,255,0.12)] [--lg-bg-2:rgba(255,255,255,0.04)]";

type Stage = "intro" | "running" | "done";

/** Timer cincin seperti desain Medical Focus semula */
const RingTimer = ({ remaining, total, finished, active }: { remaining: number; total: number; finished: boolean; active: boolean }) => {
  const r = 90;
  const c = 2 * Math.PI * r;
  const pct = total ? remaining / total : 0;
  return (
    <div className="relative flex items-center justify-center shrink-0">
      <svg viewBox="0 0 220 220" className="w-52 h-52 sm:w-60 sm:h-60 -rotate-90 drop-shadow-[0_0_20px_rgba(227,239,38,0.25)]">
        <circle cx="110" cy="110" r={r} fill="transparent" stroke="currentColor" strokeWidth="6" className="text-white/10" />
        <motion.circle
          cx="110" cy="110" r={r} fill="transparent" stroke={LIME} strokeWidth={10} strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: (1 - pct) * c }}
          transition={{ duration: 1, ease: "linear" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <AnimatePresence mode="wait">
          {finished ? (
            <motion.div key="fin" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={ios.bouncy} className="flex flex-col items-center" style={{ color: LIME }}>
              <BellRing className="w-10 h-10 mb-2 animate-bounce" />
              <span className="text-xs font-bold uppercase tracking-widest">Selesai</span>
            </motion.div>
          ) : (
            <motion.span key="time" className="text-5xl sm:text-6xl font-black tracking-tighter text-white leading-none tabular-nums">
              {fmt(Math.ceil(remaining))}
            </motion.span>
          )}
        </AnimatePresence>
        {!finished && <span className="text-[10px] opacity-40 uppercase tracking-[0.3em] font-bold mt-3 text-white">Sisa waktu</span>}
      </div>
      {active && <div className="absolute inset-0 bg-[#E3EF26]/5 blur-[60px] rounded-full animate-pulse pointer-events-none" />}
    </div>
  );
};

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
  const restart = () => {
    base.current = 0;
    startedAt.current = performance.now();
    lastIndex.current = -1;
    setElapsed(0);
  };
  const nextStep = () => {
    if (exercise.kind === "breath") return;
    if (pos.index >= exercise.steps.length - 1) {
      base.current = total;
      setElapsed(total);
      finish();
    } else {
      base.current = stepStart(exercise, pos.index + 1);
      startedAt.current = performance.now();
      setElapsed(base.current);
    }
  };

  const steps = exercise.kind === "breath" ? [] : exercise.steps;
  const step = steps[pos.index];

  return (
    <motion.div
      role="dialog"
      aria-label={exercise.title}
      initial={{ opacity: 0, y: 60 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 60 }}
      transition={ios.sheet}
      className="fixed inset-0 z-[10002] flex flex-col text-white overflow-hidden bg-[#0C342C]"
    >
      {/* Latar: ilustrasi padang rumput, digelapkan agar teks putih & timer tetap terbaca */}
      <img src={meadow} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0C342C]/35 via-[#0C342C]/55 to-[#06221B]/90" />

      {/* Bilah atas */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-12 pb-2">
        <motion.button whileTap={{ scale: 0.86 }} transition={ios.snappy} onClick={onClose} aria-label="Tutup" className={`${glass} w-11 h-11 rounded-full flex items-center justify-center`}>
          <X className="w-5 h-5 relative z-10" />
        </motion.button>
        <div className="text-center">
          <p className="text-sm font-semibold">{exercise.title}</p>
          <p className="text-[11px] opacity-70">{exercise.short}</p>
        </div>
        <span className="w-11" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 min-h-0 overflow-y-auto">
        {stage === "intro" ? (
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={ios.smooth} className="w-full max-w-sm text-center">
            <div className="rounded-[30px] overflow-hidden aspect-[16/11] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/20">
              <ExerciseCover exercise={exercise} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight mt-7">{exercise.title}</h2>
            <p className="text-sm opacity-80 mt-2 leading-relaxed">{exercise.desc}</p>
            <p className={`${glass} text-xs mt-4 leading-relaxed rounded-2xl px-4 py-3`}>
              <span className="relative z-10 opacity-85">💡 {exercise.intro}</span>
            </p>
          </motion.div>
        ) : (
          <div className="w-full max-w-sm flex flex-col items-center">
            {/* Status */}
            <div className={`${glass} px-4 py-1.5 rounded-full text-[10px] font-bold tracking-widest uppercase mb-6 flex items-center gap-2`}>
              <span className={`relative z-10 w-2 h-2 rounded-full ${running ? "animate-pulse" : ""}`} style={{ background: running ? LIME : "rgba(255,255,255,0.3)" }} />
              <span className="relative z-10">{stage === "done" ? "Latihan selesai" : running ? "Latihan sedang berjalan" : "Dijeda"}</span>
            </div>

            <RingTimer remaining={total - elapsed} total={total} finished={stage === "done"} active={running} />

            {/* Panduan */}
            <div className={`${glass} w-full rounded-[26px] p-5 mt-7 text-center`}>
              <div className="relative z-10">
                {stage === "done" ? (
                  <>
                    <p className="text-lg font-bold">Terima kasih sudah merawat dirimu</p>
                    <p className="text-sm opacity-80 mt-1.5 leading-relaxed">
                      Kamu meluangkan {doneSecs < 60 ? "waktu sejenak" : `${Math.round(doneSecs / 60)} menit`} untuk dirimu sendiri. Rasakan tubuhmu sekarang 🌿
                    </p>
                    <p className="text-xs mt-3" style={{ color: LIME }}>✓ Tercatat di ritual hari ini</p>
                  </>
                ) : exercise.kind === "breath" ? (
                  <>
                    <AnimatePresence mode="wait">
                      <motion.p key={`${pos.cycle}-${pos.index}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={ios.snappy} className="text-2xl font-black tracking-tight">
                        {exercise.pattern[pos.index].label} <span style={{ color: LIME }}>{pos.remainingInStep}</span>
                      </motion.p>
                    </AnimatePresence>
                    <p className="text-sm opacity-75 mt-1">{exercise.pattern[pos.index].cue}</p>
                    <div className="flex justify-center gap-1.5 mt-4">
                      {exercise.pattern.map((p, i) => (
                        <span
                          key={i}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${i === pos.index ? "text-[#0C342C]" : "bg-white/10 text-white/70"}`}
                          style={i === pos.index ? { background: LIME } : undefined}
                        >
                          {p.label.split(" ")[0]} {p.secs}
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] opacity-60 mt-3">Putaran {pos.cycle + 1} dari {exercise.cycles}</p>
                  </>
                ) : (
                  <div className="flex items-center gap-4 text-left">
                    {exercise.kind === "scan" ? (
                      <BodyFigure region={step?.region} className="h-32 shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl font-black text-[#0C342C] shrink-0" style={{ background: LIME }}>
                        {step?.big}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">Langkah {pos.index + 1} dari {steps.length}</p>
                      <AnimatePresence mode="wait">
                        <motion.div key={pos.index} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={ios.snappy}>
                          <p className="text-lg font-bold leading-tight mt-0.5">{step?.title}</p>
                          <p className="text-[13px] opacity-80 mt-1 leading-snug">{step?.desc}</p>
                        </motion.div>
                      </AnimatePresence>
                      <button onClick={nextStep} className="mt-2 text-xs font-bold flex items-center gap-0.5" style={{ color: LIME }}>
                        {pos.index >= steps.length - 1 ? "Selesai" : "Lanjut"} <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Kontrol bawah (seperti desain semula: tombol lime + tombol ulang) */}
      <div className="relative z-10 px-6 pb-10 pt-5 flex justify-center gap-4">
        {stage === "intro" && (
          <motion.button whileTap={{ scale: 0.94 }} transition={ios.snappy} onClick={start} className="w-full max-w-sm py-4 rounded-full text-base font-black text-[#0C342C] shadow-[0_14px_30px_-10px_rgba(227,239,38,0.4)] flex items-center justify-center gap-2" style={{ background: LIME }}>
            <Play className="w-5 h-5 fill-current" /> Mulai · {Math.round(total / 60)} menit
          </motion.button>
        )}
        {stage === "running" && (
          <>
            <motion.button whileTap={{ scale: 0.9 }} transition={ios.bouncy} onClick={() => setRunning((r) => !r)} aria-label={running ? "Jeda" : "Lanjutkan"} className="w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-colors" style={{ background: running ? "#F97316" : LIME, color: running ? "white" : "#0C342C" }}>
              {running ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
            </motion.button>
            <motion.button whileTap={{ scale: 0.9 }} transition={ios.bouncy} onClick={restart} aria-label="Ulangi" className={`${glass} w-16 h-16 rounded-full flex items-center justify-center`}>
              <RefreshCw className="w-6 h-6 relative z-10" />
            </motion.button>
            <motion.button whileTap={{ scale: 0.9 }} transition={ios.bouncy} onClick={finish} aria-label="Akhiri" className={`${glass} w-16 h-16 rounded-full flex items-center justify-center`}>
              <Square className="w-5 h-5 fill-current relative z-10" />
            </motion.button>
          </>
        )}
        {stage === "done" && (
          <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
            <button onClick={start} className={`${glass} py-3.5 rounded-full text-sm font-semibold`}>
              <span className="relative z-10">Ulangi</span>
            </button>
            <button onClick={onClose} className="py-3.5 rounded-full text-sm font-black text-[#0C342C]" style={{ background: LIME }}>
              Selesai
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default ExercisePlayer;
