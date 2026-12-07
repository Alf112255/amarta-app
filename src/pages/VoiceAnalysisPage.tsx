import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, Square, Pause, Play, X,
  Sparkles, MessageSquareHeart, CheckCircle2, RotateCcw, Stethoscope,
  ChevronRight, VolumeX, Clock, Smile, AlertCircle, Phone, Info, AudioLines, Lightbulb,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { blobToWav } from "@/lib/audio";
import { saveVoiceAnalysis } from "@/lib/history";
import { useQueryClient } from "@tanstack/react-query";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import { ios } from "@/lib/motion";

type Status = "idle" | "recording" | "paused" | "review" | "analyzing" | "completed" | "error";

type AcousticItem = {
  id: string; label: string; unit: string; value: number;
  percentile?: number; median_not_depressed?: number; median_depressed?: number;
};
type AnalysisResult = {
  model_ready: boolean;
  duration_sec: number;
  acoustic: AcousticItem[];
  prediction?: {
    probability: number; threshold: number; indicated: boolean; phq8_estimate: number;
    severity: { level: string; label: string };
    top_factors: { id: string; label: string; direction: string; impact: number }[];
  };
  model?: { dataset: string; metrics?: Record<string, Record<string, number>> };
  emotion?: {
    label: string; confidence: number; probabilities: Record<string, number>;
    datasets?: string[]; accuracy?: number;
  };
  interpretation: null | {
    mood_label: string; summary: string; insights: string[]; suggestions: string[]; seek_help: boolean;
  };
};

const BAR_COUNT = 28;
/** Model dilatih dari wawancara panjang; rekaman terlalu pendek kurang bisa diandalkan */
const MIN_SECONDS = 10;
const MAX_SECONDS = 90;
const ANALYZING_STEPS = [
  "Menyiapkan rekaman…",
  "Mengekstrak 88 fitur suara (openSMILE)…",
  "Membandingkan dengan data DAIC-WOZ…",
  "Menyusun penjelasan untukmu…",
];

const SEVERITY_STYLE: Record<string, { color: string; bar: string }> = {
  minimal: { color: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" },
  ringan: { color: "text-lime-600 dark:text-lime-400", bar: "bg-lime-500" },
  sedang: { color: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" },
  cukup_berat: { color: "text-orange-600 dark:text-orange-400", bar: "bg-orange-500" },
  berat: { color: "text-red-600 dark:text-red-400", bar: "bg-red-500" },
};

const EMOTION_EMOJI: Record<string, string> = {
  netral: "😐", senang: "😊", sedih: "😔", marah: "😠", takut: "😰", jijik: "😖",
};

const percentileText = (p: number) =>
  p >= 75 ? "lebih tinggi dari kebanyakan" : p <= 25 ? "lebih rendah dari kebanyakan" : "sekitar rata-rata";

const formatTime = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;

const VoiceAnalysisPage = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("idle");
  const [timer, setTimer] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  // Batang gelombang digerakkan langsung lewat DOM (tanpa render ulang React tiap frame)
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const smoothLevels = useRef<number[]>(new Array(BAR_COUNT).fill(0));
  const setBars = (levels: number[]) => {
    levels.forEach((lv, i) => {
      // Penghalusan: naik cepat, turun pelan (seperti meter audio di iOS)
      const prev = smoothLevels.current[i];
      const next = lv > prev ? prev + (lv - prev) * 0.6 : prev + (lv - prev) * 0.18;
      smoothLevels.current[i] = next;
      const el = barRefs.current[i];
      if (el) el.style.transform = `scaleY(${Math.max(0.06, next).toFixed(3)})`;
    });
  };
  const [micError, setMicError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playback, setPlayback] = useState(0);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed" | "off">("idle");
  const queryClient = useQueryClient();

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

  // Berhenti otomatis di batas maksimal
  useEffect(() => {
    if (status === "recording" && timer >= MAX_SECONDS) finishRecording();
  }, [timer, status]);

  // Teks bertahap saat menganalisis
  useEffect(() => {
    if (status !== "analyzing") return;
    setStepIndex(0);
    const interval = window.setInterval(() => setStepIndex((i) => Math.min(i + 1, ANALYZING_STEPS.length - 1)), 1600);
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
      // Cerminkan agar gelombang simetris dari tengah; saat dijeda, batang turun perlahan
      const paused = audioContextRef.current?.state === "suspended";
      setBars(paused ? new Array(BAR_COUNT).fill(0) : [...halfLevels.slice().reverse(), ...halfLevels]);
      animationFrameRef.current = requestAnimationFrame(update);
    };
    update();
  };

  const stopVisualizer = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    analyserRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== "closed") audioContextRef.current.close();
    smoothLevels.current = new Array(BAR_COUNT).fill(0);
    setBars(new Array(BAR_COUNT).fill(0));
  };

  const startRecording = async () => {
    setMicError(null);
    try {
      // Matikan pemrosesan bawaan browser (peredam bising, penguat otomatis, peredam gema),
      // karena itu mengubah karakter suara (volume, jitter, kejernihan) yang justru ingin diukur.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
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
      const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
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
    setResult(null);
    setAnalysisError(null);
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
    if (!audioBlob) return;
    audioPlayerRef.current?.pause();
    setAnalysisError(null);
    setStatus("analyzing");

    try {
      // 1) Rekaman -> WAV 16 kHz mono (format DAIC-WOZ)
      const { wav } = await blobToWav(audioBlob);
      // 2) Fungsi Vercel /api/voice -> openSMILE + XGBoost -> Gemini
      const { data: auth } = await supabase.auth.getSession();
      const resp = await fetch("/api/voice", {
        method: "POST",
        headers: {
          "Content-Type": "audio/wav",
          ...(auth.session ? { Authorization: `Bearer ${auth.session.access_token}` } : {}),
        },
        body: wav,
      });
      const data = (await resp.json().catch(() => null)) as (AnalysisResult & { error?: string }) | null;
      if (!resp.ok) throw new Error(data?.error ?? "Analisis gagal. Coba lagi sebentar lagi.");
      if (!data) throw new Error("Hasil analisis kosong.");
      setResult(data);
      setStatus("completed");
      // Simpan ke riwayat (tidak menghalangi tampilan hasil)
      setSaveState("idle");
      saveVoiceAnalysis(data).then((r) => {
        setSaveState(r.ok ? "saved" : r.missingTables ? "off" : "failed");
        if (r.ok) queryClient.invalidateQueries({ queryKey: ["voice-history"] });
      });
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    } catch (e) {
      console.error("Analisis suara gagal:", e);
      setAnalysisError(e instanceof Error ? e.message : "Analisis gagal.");
      setStatus("error");
    }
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
                  Ketuk mikrofon, lalu ceritakan harimu dengan santai, misalnya apa yang kamu rasakan minggu ini.
                </p>

                <div className="flex flex-wrap justify-center gap-2 mt-7">
                  {[
                    { icon: VolumeX, label: "Tempat tenang" },
                    { icon: Clock, label: "30–60 detik" },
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
                  {Array.from({ length: BAR_COUNT }, (_, i) => (
                    <span
                      key={i}
                      ref={(el) => (barRefs.current[i] = el)}
                      style={{ transform: "scaleY(0.06)" }}
                      className={`w-[5px] h-full rounded-full bg-gradient-to-b from-[#9DB51E] via-[#076653] to-[#9DB51E] dark:from-[#E3EF26] dark:via-[#4FB286] dark:to-[#E3EF26] origin-center will-change-transform transition-opacity duration-300 ${
                        status === "recording" ? "opacity-100" : "opacity-40"
                      }`}
                    />
                  ))}
                </div>

                <p className="text-xs text-muted-foreground h-4 mb-6">
                  {timer < MIN_SECONDS
                    ? `Bicara minimal ${MIN_SECONDS} detik (${MIN_SECONDS - timer} lagi)`
                    : status === "paused"
                      ? "Ketuk lanjut untuk meneruskan"
                      : timer < 30
                        ? "Semakin lama (30 detik+), hasil semakin akurat"
                        : "Ketuk selesai jika sudah cukup"}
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

            {status === "error" && (
              <motion.div
                key="error"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={ios.smooth}
                className="flex flex-col items-center text-center py-2"
              >
                <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-5">
                  <AlertCircle className="w-8 h-8 text-red-500" />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">Analisis belum berhasil</h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-xs leading-relaxed">{analysisError}</p>
                <div className="grid grid-cols-2 gap-3 w-full max-w-sm mt-7">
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
                    <Sparkles className="w-4 h-4 relative z-10" /> <span className="relative z-10">Coba lagi</span>
                  </motion.button>
                </div>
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
          {status === "completed" && result && (
            <motion.div
              ref={resultsRef}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={ios.smooth}
              className="mt-8 space-y-4 scroll-mt-6"
            >
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-foreground">Hasil Analisis</h3>
                  {saveState === "saved" && (
                    <button onClick={() => navigate("/resilience")} className="text-[11px] font-semibold text-[#076653] dark:text-[#E3EF26]">
                      ✓ Tersimpan ke riwayat · Lihat tren →
                    </button>
                  )}
                  {saveState === "failed" && <p className="text-[11px] text-red-500">Gagal menyimpan ke riwayat.</p>}
                </div>
                {result.interpretation?.mood_label && (
                  <span className="liquid-glass rounded-full px-3 py-1 text-xs font-semibold text-[#076653] dark:text-[#E3EF26]">
                    <span className="relative z-10">{result.interpretation.mood_label}</span>
                  </span>
                )}
              </div>

              {/* Ringkasan dari Gemini */}
              {result.interpretation && (
                <div className="rounded-[28px] p-6 bg-gradient-to-br from-[#076653] to-[#0C342C] text-white shadow-[0_20px_40px_-18px_rgba(7,102,83,0.6)] ring-1 ring-white/10">
                  <div className="flex items-center gap-2.5 mb-3">
                    <Sparkles className="w-5 h-5 text-[#E3EF26]" />
                    <h4 className="font-semibold">Ringkasan</h4>
                  </div>
                  <p className="text-sm leading-relaxed text-white/90">{result.interpretation.summary}</p>
                  {result.interpretation.insights.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {result.interpretation.insights.map((item, i) => (
                        <li key={i} className="flex gap-2.5 text-sm text-white/80 leading-relaxed">
                          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#E3EF26] shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Kesan emosi (model RAVDESS / CREMA-D) */}
              {result.emotion && <EmotionCard emotion={result.emotion} />}

              {/* Indikasi dari model XGBoost (hanya tampil jika model DAIC-WOZ sudah aktif) */}
              {result.prediction && <IndicationCard prediction={result.prediction} />}

              {/* Ringkasan & saran AI tidak tersedia (mis. Gemini sedang sibuk) */}
              {!result.interpretation && (
                <div className="liquid-glass-card rounded-[24px] p-5 flex gap-3">
                  <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ringkasan dan saran dari AI sedang tidak tersedia. Hasil pengukuran suaramu di bawah tetap akurat;
                    coba analisis lagi beberapa saat lagi untuk mendapatkan saran.
                  </p>
                </div>
              )}

              {/* Fitur akustik + pembanding DAIC-WOZ */}
              <div className="liquid-glass-card rounded-[28px] p-5">
                <div className="flex items-center gap-2.5 mb-1">
                  <AudioLines className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" />
                  <h4 className="font-semibold text-foreground">Karakteristik suaramu</h4>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  {result.acoustic.some((a) => a.percentile !== undefined)
                    ? "Dibandingkan dengan peserta dataset riset DAIC-WOZ."
                    : `Diukur dari ${result.duration_sec} detik rekamanmu.`}
                </p>
                <div className="divide-y divide-foreground/5">
                  {result.acoustic.map((a) => (
                    <AcousticRow key={a.id} item={a} />
                  ))}
                </div>
              </div>

              {/* Faktor paling berpengaruh */}
              {result.prediction && result.prediction.top_factors.length > 0 && (
                <div className="liquid-glass-card rounded-[28px] p-5">
                  <div className="flex items-center gap-2.5 mb-4">
                    <Lightbulb className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" />
                    <h4 className="font-semibold text-foreground">Yang paling memengaruhi hasil</h4>
                  </div>
                  <div className="space-y-3">
                    {result.prediction.top_factors.map((f) => {
                      const max = Math.max(...result.prediction!.top_factors.map((x) => x.impact), 0.001);
                      const up = f.direction === "menaikkan";
                      return (
                        <div key={f.id}>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-foreground font-medium">{f.label}</span>
                            <span className={up ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}>
                              {up ? "↑ menaikkan risiko" : "↓ menurunkan risiko"}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${(f.impact / max) * 100}%` }}
                              transition={{ ...ios.smooth, delay: 0.1 }}
                              className={`h-full rounded-full ${up ? "bg-amber-500" : "bg-emerald-500"}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Saran dari Gemini */}
              {result.interpretation && result.interpretation.suggestions.length > 0 && (
                <div className="liquid-glass-card rounded-[28px] p-6">
                  <div className="flex items-center gap-2.5 mb-3">
                    <MessageSquareHeart className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" />
                    <h4 className="font-semibold text-foreground">Saran untukmu</h4>
                  </div>
                  <ul className="space-y-2.5">
                    {result.interpretation.suggestions.map((sug, i) => (
                      <li key={i} className="flex gap-3 text-sm text-muted-foreground leading-relaxed">
                        <span className="w-5 h-5 rounded-full bg-[#076653]/10 dark:bg-white/10 text-[#076653] dark:text-[#E3EF26] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        {sug}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Ajakan mencari bantuan jika ada indikasi */}
              {(result.interpretation?.seek_help || result.prediction?.indicated) && (
                <div className="liquid-glass-card rounded-[28px] p-5 ring-1 ring-amber-500/30">
                  <p className="text-sm font-semibold text-foreground">Kamu tidak harus menghadapinya sendirian</p>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                    Bercerita ke tenaga profesional bisa sangat membantu. Kamu bisa konsultasi lewat AMARTA, atau
                    menghubungi layanan kesehatan jiwa SEJIWA di 119 ext. 8 (gratis).
                  </p>
                  <a
                    href="tel:119"
                    className="liquid-glass mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-foreground"
                  >
                    <Phone className="w-4 h-4 relative z-10" /> <span className="relative z-10">Telepon 119</span>
                  </a>
                </div>
              )}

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

              <p className="text-[11px] text-muted-foreground text-center px-6 pt-2 leading-relaxed">
                Hasil ini adalah perkiraan otomatis dari suara, bukan diagnosis medis.{" "}
                {result.prediction
                  ? "Skrining gejala dilatih dari dataset riset DAIC-WOZ (wawancara berbahasa Inggris), "
                  : ""}
                {result.emotion ? "Kesan emosi dilatih dari rekaman aktor RAVDESS & CREMA-D, " : ""}
                sehingga akurasinya terbatas untuk rekaman ponsel dan bahasa lain.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
};

const IndicationCard = ({ prediction }: { prediction: NonNullable<AnalysisResult["prediction"]> }) => {
  const style = SEVERITY_STYLE[prediction.severity.level] ?? SEVERITY_STYLE.sedang;
  const pct = Math.min(100, (prediction.phq8_estimate / 24) * 100);
  return (
    <div className="liquid-glass-card rounded-[28px] p-5">
      <p className="text-xs font-medium text-muted-foreground">Perkiraan tingkat gejala depresi dari suara</p>
      <div className="flex items-end justify-between mt-2">
        <p className={`text-3xl font-bold tracking-tight ${style.color}`}>{prediction.severity.label}</p>
        <p className="text-xs text-muted-foreground mb-1">
          skor PHQ-8 ≈ <span className="font-semibold text-foreground">{prediction.phq8_estimate}</span> / 24
        </p>
      </div>
      {/* Skala PHQ-8: 0-4 minimal, 5-9 ringan, 10-14 sedang, 15-19 cukup berat, 20-24 berat */}
      <div className="relative mt-4">
        <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
          <span className="flex-[5] bg-emerald-500/70" />
          <span className="flex-[5] bg-lime-500/70" />
          <span className="flex-[5] bg-amber-500/70" />
          <span className="flex-[5] bg-orange-500/70" />
          <span className="flex-[5] bg-red-500/70" />
        </div>
        <motion.span
          initial={{ left: 0 }}
          animate={{ left: `${pct}%` }}
          transition={{ ...ios.bouncy, delay: 0.2 }}
          className="absolute -top-1 w-4 h-4 -ml-2 rounded-full bg-white border-2 border-foreground/70 shadow"
        />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
        <span>Minimal</span>
        <span>Berat</span>
      </div>
      <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
        {prediction.indicated
          ? "Pola suaramu memiliki beberapa kemiripan dengan peserta riset yang melaporkan gejala depresi."
          : "Pola suaramu lebih mirip dengan peserta riset yang tidak melaporkan gejala depresi."}
      </p>
    </div>
  );
};

const EmotionCard = ({ emotion }: { emotion: NonNullable<AnalysisResult["emotion"]> }) => (
  <div className="liquid-glass-card rounded-[28px] p-5">
    <p className="text-xs font-medium text-muted-foreground">Kesan emosi dari nada suaramu</p>
    <div className="flex items-center gap-3 mt-2">
      <span className="text-4xl" aria-hidden>{EMOTION_EMOJI[emotion.label] ?? "🙂"}</span>
      <div>
        <p className="text-2xl font-bold tracking-tight text-foreground capitalize">{emotion.label}</p>
        <p className="text-xs text-muted-foreground">
          {emotion.confidence >= 0.5 ? "cukup jelas" : "samar, campuran beberapa emosi"}
        </p>
      </div>
    </div>
    <div className="mt-4 space-y-2">
      {Object.entries(emotion.probabilities).map(([label, p]) => (
        <div key={label} className="flex items-center gap-3">
          <span className="w-14 text-xs text-muted-foreground capitalize">{label}</span>
          <div className="flex-1 h-1.5 rounded-full bg-foreground/10 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${p * 100}%` }}
              transition={{ ...ios.smooth, delay: 0.1 }}
              className={`h-full rounded-full ${label === emotion.label ? "bg-[#076653] dark:bg-[#E3EF26]" : "bg-foreground/25"}`}
            />
          </div>
          <span className="w-9 text-right text-[11px] tabular-nums text-muted-foreground">{Math.round(p * 100)}%</span>
        </div>
      ))}
    </div>
    <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
      Ditebak dari nada suara saja, bukan dari isi ceritamu. Model ini belajar dari rekaman aktor, jadi anggap sebagai
      gambaran kasar.
    </p>
  </div>
);

const AcousticRow = ({ item }: { item: AcousticItem }) => (
  <div className="py-3 first:pt-0 last:pb-0">
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-sm text-foreground">{item.label}</span>
      <span className="text-sm font-semibold tabular-nums text-foreground shrink-0">
        {item.value}
        {item.unit && <span className="text-xs font-normal text-muted-foreground"> {item.unit}</span>}
      </span>
    </div>
    {item.percentile !== undefined && (
      <>
        <div className="relative h-1.5 rounded-full bg-foreground/10 mt-2">
          <motion.span
            initial={{ left: "50%" }}
            animate={{ left: `${item.percentile}%` }}
            transition={ios.bouncy}
            className="absolute top-1/2 -translate-y-1/2 -ml-1.5 w-3 h-3 rounded-full bg-[#076653] dark:bg-[#E3EF26] ring-2 ring-white dark:ring-black/40"
          />
        </div>
        <p className="text-[11px] text-muted-foreground mt-1.5">
          {percentileText(item.percentile)} peserta (persentil {item.percentile})
        </p>
      </>
    )}
  </div>
);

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

export default VoiceAnalysisPage;
