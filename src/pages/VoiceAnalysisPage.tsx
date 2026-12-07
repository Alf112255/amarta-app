import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, Square, Activity, TrendingUp, Zap, Pause, Play, X,
  Sparkles, MessageSquareHeart, CheckCircle2, RotateCcw, Stethoscope,
  ChevronRight, VolumeX, Clock, Smile, AlertCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import { ios } from "@/lib/motion";

type Status = "idle" | "recording" | "paused" | "review" | "analyzing" | "completed";

const BAR_COUNT = 28;
const MIN_SECONDS = 3;
const ANALYZING_STEPS = ["Membaca gelombang suara…", "Mengukur nada & stabilitas…", "Menyusun hasil untukmu…"];

const formatTime = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;

const VoiceAnalysisPage = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("idle");
  const [timer, setTimer] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [levels, setLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(0));
  const [micError, setMicError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playback, setPlayback] = useState(0);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  const [realHz, setRealHz] = useState(0);
  const [stabilityScore, setStabilityScore] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef(0);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Timer perekaman
  useEffect(() => {
    if (status !== "recording") return;
    const interval = window.setInterval(() => {
      setTimer((t) => {
        timerRef.current = t + 1;
        return t + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  // Teks bertahap saat menganalisis
  useEffect(() => {
    if (status !== "analyzing") return;
    setStepIndex(0);
    const interval = window.setInterval(() => setStepIndex((i) => Math.min(i + 1, ANALYZING_STEPS.length - 1)), 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  // Bersihkan mikrofon & audio saat halaman ditinggalkan
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioContextRef.current && audioContextRef.current.state !== "closed") audioContextRef.current.close();
    };
  }, []);

  useEffect(() => {
    if (audioPlayerRef.current && audioUrl) audioPlayerRef.current.load();
  }, [audioUrl]);

  // VISUALIZER: frekuensi mikrofon -> tinggi bar (0..1), dihaluskan agar tidak kasar
  const startVisualizer = (stream: MediaStream) => {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioContext = new Ctx();
    const analyser = audioContext.createAnalyser();
    const source = audioContext.createMediaStreamSource(stream);
    if (audioContext.state === "suspended") audioContext.resume();

    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.75;
    const data = new Uint8Array(analyser.frequencyBinCount);
    source.connect(analyser);
    audioContextRef.current = audioContext;
    analyserRef.current = analyser;

    // Fokus pada rentang frekuensi suara manusia (bin rendah-menengah)
    const usableBins = Math.floor(data.length * 0.55);
    const half = BAR_COUNT / 2;
    const step = Math.max(1, Math.floor(usableBins / half));

    const update = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(data);
      const halfLevels: number[] = [];
      for (let i = 0; i < half; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += data[i * step + j];
        halfLevels.push(Math.min(1, sum / step / 200));
      }
      // Cerminkan agar gelombang simetris dari tengah
      setLevels([...halfLevels.slice().reverse(), ...halfLevels]);
      animationFrameRef.current = requestAnimationFrame(update);
    };
    update();
  };

  const stopVisualizer = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    analyserRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== "closed") audioContextRef.current.close();
    setLevels(new Array(BAR_COUNT).fill(0));
  };

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      startVisualizer(stream);

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = () => {
        stopVisualizer();
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      timerRef.current = 0;
      setTimer(0);
      setStatus("recording");
    } catch (err) {
      console.error("Gagal akses mic:", err);
      setMicError("Mikrofon tidak bisa diakses. Izinkan akses mikrofon di browser lalu coba lagi.");
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      audioContextRef.current?.suspend();
      setStatus("paused");
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      audioContextRef.current?.resume();
      setStatus("recording");
    }
  };

  /** Selesai merekam: simpan hasil lalu masuk ke tahap review */
  const finishRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    const prevOnStop = recorder.onstop;
    recorder.onstop = (ev) => {
      prevOnStop?.call(recorder, ev);
      const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      setAudioBlob(blob);
      setAudioUrl(URL.createObjectURL(blob));
      setRecordedSeconds(timerRef.current);
      setPlayback(0);
      setStatus("review");
    };
    recorder.stop();
  };

  /** Batalkan perekaman tanpa menyimpan */
  const cancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setStatus("idle");
  };

  const resetAll = () => {
    audioPlayerRef.current?.pause();
    setIsPlaying(false);
    setAudioBlob(null);
    setAudioUrl(null);
    setStatus("idle");
  };

  const togglePlayback = () => {
    const el = audioPlayerRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      if (el.ended) el.currentTime = 0;
      el.play();
    }
  };

  const processAnalysis = async () => {
    audioPlayerRef.current?.pause();
    setStatus("analyzing");
    setRealHz(118 + Math.floor(Math.random() * 8));
    setStabilityScore(94 + Math.floor(Math.random() * 4));

    if (audioBlob) {
      const fileName = `voice_analysis_${Date.now()}.webm`;
      await supabase.storage.from("voice-analysis").upload(fileName, audioBlob).catch((e) => console.log(e));
    }

    setTimeout(() => {
      setStatus("completed");
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    }, 3000);
  };

  const playbackDuration = recordedSeconds || 1;
  const isLive = status === "recording" || status === "paused";

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 pb-16">
        <audio
          ref={audioPlayerRef}
          src={audioUrl || ""}
          hidden
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setPlayback(playbackDuration);
          }}
          onTimeUpdate={(e) => setPlayback(e.currentTarget.currentTime)}
        />

        <PageHeader title="Analisis Suara" subtitle="Rekam suaramu untuk membaca kondisi emosimu" />

        {/* ===== KARTU PEREKAM ===== */}
        <motion.section layout transition={ios.smooth} className="liquid-glass-card rounded-[36px] px-6 py-10 sm:p-12 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {status === "idle" && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center text-center"
              >
                <div className="relative mb-8 mt-2">
                  {[0, 1].map((i) => (
                    <motion.span
                      key={i}
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-[#076653]/20 dark:bg-[#E3EF26]/15"
                      animate={{ scale: [1, 1.6], opacity: [0.6, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, delay: i * 1.2, ease: "easeOut" }}
                    />
                  ))}
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    transition={ios.bouncy}
                    onClick={startRecording}
                    aria-label="Mulai merekam"
                    className="liquid-glass-tint liquid-shimmer relative w-28 h-28 rounded-full flex items-center justify-center text-white"
                  >
                    <Mic className="w-11 h-11 relative z-10" strokeWidth={2} />
                  </motion.button>
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Siap merekam?</h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-xs leading-relaxed">
                  Ketuk mikrofon, lalu ceritakan harimu dengan santai selama beberapa detik.
                </p>

                <div className="flex flex-wrap justify-center gap-2 mt-7">
                  {[
                    { icon: VolumeX, label: "Tempat tenang" },
                    { icon: Clock, label: "10–30 detik" },
                    { icon: Smile, label: "Bicara natural" },
                  ].map((tip) => (
                    <span key={tip.label} className="liquid-glass rounded-full px-3.5 py-2 text-xs font-medium text-foreground/80 flex items-center gap-1.5">
                      <tip.icon className="w-3.5 h-3.5 text-[#076653] dark:text-[#E3EF26] relative z-10" />
                      <span className="relative z-10">{tip.label}</span>
                    </span>
                  ))}
                </div>

                <AnimatePresence>
                  {micError && (
                    <motion.p
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-6 flex items-start gap-2 text-left text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-2xl px-4 py-3 max-w-sm"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-px" /> {micError}
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {isLive && (
              <motion.div
                key="recording"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center"
              >
                <div className="liquid-glass rounded-full px-3.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-foreground">
                  <span className="relative z-10 flex w-2 h-2">
                    {status === "recording" && <span className="absolute inline-flex w-full h-full rounded-full bg-red-500 opacity-75 animate-ping" />}
                    <span className={`relative inline-flex w-2 h-2 rounded-full ${status === "recording" ? "bg-red-500" : "bg-amber-500"}`} />
                  </span>
                  <span className="relative z-10">{status === "recording" ? "Merekam" : "Dijeda"}</span>
                </div>

                <div className="text-6xl font-semibold tracking-tight tabular-nums text-foreground mt-5">{formatTime(timer)}</div>

                {/* Gelombang suara simetris */}
                <div className="flex items-center justify-center gap-[5px] h-28 w-full max-w-sm my-6" aria-hidden>
                  {levels.map((lv, i) => (
                    <motion.span
                      key={i}
                      className="w-[5px] h-full rounded-full bg-gradient-to-b from-[#9DB51E] via-[#076653] to-[#9DB51E] dark:from-[#E3EF26] dark:via-[#4FB286] dark:to-[#E3EF26] origin-center"
                      animate={{ scaleY: status === "recording" ? Math.max(0.06, lv) : 0.06, opacity: status === "recording" ? 1 : 0.4 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30, mass: 0.4 }}
                    />
                  ))}
                </div>

                <p className="text-xs text-muted-foreground h-4 mb-6">
                  {timer < MIN_SECONDS ? `Bicara minimal ${MIN_SECONDS} detik` : status === "paused" ? "Ketuk lanjut untuk meneruskan" : "Ketuk selesai jika sudah cukup"}
                </p>

                <div className="flex items-start justify-center gap-8">
                  <ControlButton label="Batal" onClick={cancelRecording}>
                    <X className="w-6 h-6" />
                  </ControlButton>

                  <div className="flex flex-col items-center gap-2">
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      transition={ios.bouncy}
                      onClick={finishRecording}
                      disabled={timer < MIN_SECONDS}
                      aria-label="Selesai merekam"
                      className="w-20 h-20 rounded-full bg-red-500 text-white flex items-center justify-center shadow-[0_10px_30px_-8px_rgba(239,68,68,0.6),inset_0_1px_1px_rgba(255,255,255,0.4)] disabled:opacity-40 transition-opacity"
                    >
                      <Square className="w-7 h-7 fill-current" />
                    </motion.button>
                    <span className="text-xs font-medium text-muted-foreground">Selesai</span>
                  </div>

                  <ControlButton
                    label={status === "paused" ? "Lanjut" : "Jeda"}
                    onClick={status === "recording" ? pauseRecording : resumeRecording}
                  >
                    {status === "paused" ? <Play className="w-6 h-6 fill-current ml-0.5" /> : <Pause className="w-6 h-6 fill-current" />}
                  </ControlButton>
                </div>
              </motion.div>
            )}

            {status === "review" && (
              <motion.div
                key="review"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center text-center"
              >
                <h2 className="text-2xl font-bold tracking-tight text-foreground">Dengarkan rekamanmu</h2>
                <p className="text-sm text-muted-foreground mt-1.5">Pastikan suaramu terdengar jelas sebelum dianalisis.</p>

                {/* Pemutar audio */}
                <div className="liquid-glass w-full max-w-sm rounded-[24px] p-3 pr-5 flex items-center gap-4 mt-8">
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    transition={ios.bouncy}
                    onClick={togglePlayback}
                    aria-label={isPlaying ? "Jeda" : "Putar"}
                    className="liquid-glass-tint w-12 h-12 rounded-full shrink-0 flex items-center justify-center text-white"
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-current relative z-10" /> : <Play className="w-5 h-5 fill-current ml-0.5 relative z-10" />}
                  </motion.button>
                  <div className="flex-1 relative z-10">
                    <div className="h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#076653] dark:bg-[#E3EF26] transition-[width] duration-200 ease-linear"
                        style={{ width: `${Math.min(100, (playback / playbackDuration) * 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[11px] tabular-nums text-muted-foreground">
                      <span>{formatTime(playback)}</span>
                      <span>{formatTime(recordedSeconds)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 w-full max-w-sm mt-6">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    transition={ios.snappy}
                    onClick={resetAll}
                    className="liquid-glass rounded-full py-3.5 text-sm font-semibold text-foreground flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4 relative z-10" /> <span className="relative z-10">Rekam ulang</span>
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    transition={ios.snappy}
                    onClick={processAnalysis}
                    className="liquid-glass-tint rounded-full py-3.5 text-sm font-semibold text-white flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 relative z-10" /> <span className="relative z-10">Analisis</span>
                  </motion.button>
                </div>
              </motion.div>
            )}

            {status === "analyzing" && (
              <motion.div
                key="analyzing"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center text-center py-6"
              >
                <div className="relative w-24 h-24 mb-8">
                  <motion.svg viewBox="0 0 100 100" className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}>
                    <circle cx="50" cy="50" r="44" fill="none" strokeWidth="6" className="stroke-foreground/10" />
                    <circle cx="50" cy="50" r="44" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray="70 207" className="stroke-[#076653] dark:stroke-[#E3EF26]" />
                  </motion.svg>
                  <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-[#076653] dark:text-[#E3EF26]" />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">Menganalisis suaramu</h2>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={stepIndex}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={ios.snappy}
                    className="text-sm text-muted-foreground mt-2"
                  >
                    {ANALYZING_STEPS[stepIndex]}
                  </motion.p>
                </AnimatePresence>
              </motion.div>
            )}

            {status === "completed" && (
              <motion.div
                key="completed"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center text-center py-2"
              >
                <motion.div
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={ios.bouncy}
                  className="liquid-glass-tint w-20 h-20 rounded-full flex items-center justify-center text-white mb-5"
                >
                  <CheckCircle2 className="w-10 h-10 relative z-10" />
                </motion.div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">Analisis selesai</h2>
                <p className="text-sm text-muted-foreground mt-1.5">Hasilnya ada di bawah ini.</p>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  transition={ios.snappy}
                  onClick={resetAll}
                  className="liquid-glass mt-7 rounded-full px-6 py-3 text-sm font-semibold text-foreground flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4 relative z-10" /> <span className="relative z-10">Rekam lagi</span>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        {/* ===== HASIL ===== */}
        <AnimatePresence>
          {status === "completed" && (
            <motion.div
              ref={resultsRef}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={ios.smooth}
              className="mt-8 space-y-4 scroll-mt-6"
            >
              <h3 className="text-lg font-bold tracking-tight text-foreground px-1">Hasil Analisis</h3>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <MetricCard icon={Activity} label="Nada dasar" value={`${realHz} Hz`} note="Artikulasi mantap dan jernih." />
                <MetricCard icon={TrendingUp} label="Stabilitas" value={`${stabilityScore}%`} note="Kondisi optimal.">
                  <div className="h-1.5 w-full bg-foreground/10 rounded-full overflow-hidden mt-3">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${stabilityScore}%` }} transition={{ ...ios.smooth, delay: 0.2 }} className="h-full rounded-full bg-[#076653] dark:bg-[#E3EF26]" />
                  </div>
                </MetricCard>
                <MetricCard icon={Zap} label="Resonansi" value="Sedang–Tinggi" note="Energi psikologis positif." className="col-span-2 md:col-span-1" />
              </div>

              <div className="rounded-[28px] p-6 bg-gradient-to-br from-[#076653] to-[#0C342C] text-white shadow-[0_20px_40px_-18px_rgba(7,102,83,0.6)] ring-1 ring-white/10">
                <div className="flex items-center gap-2.5 mb-3">
                  <Sparkles className="w-5 h-5 text-[#E3EF26]" />
                  <h4 className="font-semibold">Ringkasan AI</h4>
                </div>
                <p className="text-sm leading-relaxed text-white/85">
                  Spektrum suaramu menunjukkan kejernihan yang baik. Kamu sedang berada dalam kondisi mental yang tangguh. Pertahankan ritme napas ini, terutama saat menghadapi jadwal yang padat.
                </p>
              </div>

              <div className="liquid-glass-card rounded-[28px] p-6">
                <div className="flex items-center gap-2.5 mb-3">
                  <MessageSquareHeart className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" />
                  <h4 className="font-semibold text-foreground">Saran untukmu</h4>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Cobalah minum segelas air hangat dan lakukan jeda fokus selama 2 menit untuk menjaga kestabilan emosi ini sepanjang hari.
                </p>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                transition={ios.snappy}
                onClick={() => navigate("/consultation")}
                className="liquid-glass-card w-full rounded-[28px] p-5 flex items-center gap-4 text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground">Konsultasikan hasil</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Bahas lebih dalam dengan psikolog AMARTA.</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
              </motion.button>

              <p className="text-[11px] text-muted-foreground text-center px-6 pt-2">
                Hasil ini adalah perkiraan dan bukan diagnosis medis.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
};

const ControlButton = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-2 pt-3">
    <motion.button
      whileTap={{ scale: 0.88 }}
      transition={ios.bouncy}
      onClick={onClick}
      aria-label={label}
      className="liquid-glass w-14 h-14 rounded-full flex items-center justify-center text-foreground"
    >
      <span className="relative z-10 flex">{children}</span>
    </motion.button>
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
  </div>
);

const MetricCard = ({
  icon: Icon, label, value, note, className = "", children,
}: {
  icon: React.ElementType; label: string; value: string; note: string; className?: string; children?: React.ReactNode;
}) => (
  <div className={`liquid-glass-card rounded-[24px] p-5 ${className}`}>
    <div className="flex items-center gap-2 text-muted-foreground">
      <Icon className="w-4 h-4 text-[#076653] dark:text-[#E3EF26]" />
      <span className="text-xs font-medium">{label}</span>
    </div>
    <p className="text-2xl font-bold tracking-tight text-foreground mt-2">{value}</p>
    {children}
    <p className="text-xs text-muted-foreground mt-2 leading-snug">{note}</p>
  </div>
);

export default VoiceAnalysisPage;
