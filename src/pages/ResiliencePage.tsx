import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Brain, CalendarDays, ChevronRight, Mic2, TrendingUp, Waves, Zap, Smile } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import HistoryNotice from "@/components/HistoryNotice";
import { ios } from "@/lib/motion";
import { fetchMoods, fetchVoiceHistory } from "@/lib/history";
import {
  EMOTIONS, METRICS, MOODS, resilience, weeklyTrends, type MetricKey,
} from "@/lib/insights";

const EMOTION_COLORS: Record<string, string> = {
  senang: "#9DB51E", netral: "#7FA7A0", sedih: "#5B7DB1", marah: "#cc5833", takut: "#9A6FB0", jijik: "#B08A4F",
};
const EMOTION_EMOJI: Record<string, string> = {
  netral: "😐", senang: "😊", sedih: "😔", marah: "😠", takut: "😰", jijik: "😖",
};
const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const ScoreRing = ({ score }: { score: number | null }) => {
  const r = 80;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex items-center justify-center">
      <svg viewBox="0 0 200 200" className="w-44 h-44 sm:w-56 sm:h-56 -rotate-90">
        <circle cx="100" cy="100" r={r} fill="transparent" stroke="currentColor" strokeWidth="12" className="text-white/10" />
        <motion.circle
          cx="100" cy="100" r={r} fill="transparent" stroke="#E3EF26" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - ((score ?? 0) / 100) * c }}
          transition={{ ...ios.smooth, delay: 0.15 }}
        />
      </svg>
      <div className="absolute flex flex-col items-center text-white">
        <span className="text-4xl sm:text-5xl font-bold tracking-tight">{score ?? "–"}</span>
        <span className="text-[11px] opacity-70 mt-1">dari 100</span>
      </div>
    </div>
  );
};

const Card = ({ title, icon: Icon, children, subtitle }: {
  title: string; icon: React.ElementType; children: React.ReactNode; subtitle?: string;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={ios.smooth}
    className="liquid-glass-card p-5 sm:p-6 rounded-[28px]"
  >
    <div className="flex items-center gap-2.5 mb-1">
      <Icon className="w-5 h-5 text-[#076653] dark:text-[#E3EF26]" />
      <h3 className="font-semibold text-foreground">{title}</h3>
    </div>
    {subtitle && <p className="text-xs text-muted-foreground mb-4">{subtitle}</p>}
    {!subtitle && <div className="mb-3" />}
    {children}
  </motion.div>
);

const tooltipStyle = {
  contentStyle: {
    borderRadius: 14, border: "none", background: "rgba(255,255,255,0.92)",
    boxShadow: "0 8px 24px -8px rgba(0,0,0,0.25)", fontSize: 12,
  },
};

const ResiliencePage = () => {
  const navigate = useNavigate();
  const [metric, setMetric] = useState<MetricKey>("pitchVar");
  const voicesQ = useQuery({ queryKey: ["voice-history"], queryFn: () => fetchVoiceHistory(70) });
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });

  const voices = useMemo(() => voicesQ.data?.data ?? [], [voicesQ.data]);
  const moods = useMemo(() => moodsQ.data?.data ?? [], [moodsQ.data]);
  const missing = !!(voicesQ.data?.missingTables || moodsQ.data?.missingTables);
  const loading = voicesQ.isLoading || moodsQ.isLoading;

  const res = useMemo(() => resilience(voices, moods), [voices, moods]);
  const weeks = useMemo(() => weeklyTrends(voices, moods, 8), [voices, moods]);
  const hasData = voices.length > 0 || moods.length > 0;
  const emotionWeeks = weeks.map((w) => ({ label: w.label, ...w.emotions }));
  const metricWeeks = weeks.map((w) => ({ label: w.label, value: w.metrics[metric] ?? null }));
  const recent = [...voices].reverse().slice(0, 5);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto w-full flex flex-col pb-16 px-4 sm:px-8 overflow-x-hidden">
        <PageHeader title="Dasbor Ketahanan" subtitle="Dihitung dari mood harian & analisis suaramu" />
        <HistoryNotice missingTables={missing} />

        {/* ===== SKOR ===== */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ios.smooth}
          className="mb-5 p-7 sm:p-10 bg-gradient-to-br from-[#076653] to-[#0C342C] rounded-[36px] text-white relative overflow-hidden shadow-[0_24px_48px_-20px_rgba(7,102,83,0.6)] ring-1 ring-white/10"
        >
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex flex-col items-center md:items-start text-center md:text-left flex-1">
              <div className="liquid-glass px-4 py-1.5 rounded-full text-[11px] font-semibold mb-5 text-white">
                <span className="relative z-10">{loading ? "Memuat…" : res.status.label}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold mb-2 tracking-tight">Skor ketahanan minggu ini</h2>
              {loading ? (
                <p className="text-sm opacity-75">Mengambil riwayatmu…</p>
              ) : hasData ? (
                <>
                  <p className="text-sm leading-relaxed opacity-80 max-w-sm">
                    {res.change === null
                      ? "Belum ada data minggu lalu untuk dibandingkan."
                      : res.change > 0
                        ? `Naik ${res.change} poin dibanding minggu lalu. Pertahankan, ya!`
                        : res.change < 0
                          ? `Turun ${Math.abs(res.change)} poin dibanding minggu lalu. Pelan-pelan saja.`
                          : "Sama seperti minggu lalu."}
                  </p>
                  <p className="text-xs opacity-60 mt-2">{res.activeDays} dari 7 hari terakhir tercatat</p>
                </>
              ) : (
                <>
                  <p className="text-sm leading-relaxed opacity-80 max-w-sm">
                    Skor dihitung dari mood harian dan analisis suaramu. Mulai dengan salah satunya.
                  </p>
                  <div className="flex gap-2 mt-5">
                    <button onClick={() => navigate("/dashboard")} className="liquid-glass rounded-full px-4 py-2.5 text-xs font-semibold text-white flex items-center gap-1.5">
                      <Smile className="w-4 h-4 relative z-10" /><span className="relative z-10">Catat mood</span>
                    </button>
                    <button onClick={() => navigate("/voice")} className="liquid-glass rounded-full px-4 py-2.5 text-xs font-semibold text-white flex items-center gap-1.5">
                      <Mic2 className="w-4 h-4 relative z-10" /><span className="relative z-10">Rekam suara</span>
                    </button>
                  </div>
                </>
              )}
            </div>
            <ScoreRing score={res.score} />
          </div>
          <div className="absolute top-[-30%] right-[-10%] w-80 h-80 bg-[#E3EF26]/10 blur-[100px] rounded-full" />
        </motion.div>

        {hasData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {/* 7 hari terakhir */}
            <Card title="7 hari terakhir" icon={TrendingUp} subtitle="Skor harian (0–100). Kotak putus-putus = belum ada catatan.">
              <div className="flex items-end justify-between h-32 gap-2 px-1">
                {res.last7.map((d, i) => {
                  const day = new Date(d.date + "T00:00:00");
                  return (
                    <div key={d.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      {d.score === null ? (
                        <div className="w-full h-3 rounded-lg border border-dashed border-foreground/20" />
                      ) : (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${Math.max(d.score, 6)}%` }}
                          transition={{ ...ios.bouncy, delay: i * 0.05 }}
                          className={`w-full rounded-t-xl rounded-b-md ${i === 6 ? "bg-[#076653] dark:bg-[#E3EF26]" : "bg-[#076653]/35 dark:bg-[#E3EF26]/40"}`}
                          title={`${d.score}`}
                        />
                      )}
                      <span className="text-[10px] font-semibold text-muted-foreground">{DAY_NAMES[day.getDay()]}</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Tren mingguan */}
            <Card title="Tren mingguan" icon={CalendarDays} subtitle="Rata-rata skor per minggu, 8 minggu terakhir.">
              <div className="h-36 -ml-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeks} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-foreground/10" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={32} />
                    <Tooltip {...tooltipStyle} formatter={(v) => [v, "Skor"]} />
                    <Line type="monotone" dataKey="score" stroke="#076653" strokeWidth={3} dot={{ r: 3 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Emosi per minggu */}
            <Card title="Emosi suara per minggu" icon={Waves} subtitle="Emosi dominan dari setiap analisis suara.">
              {voices.length ? (
                <>
                  <div className="h-40 -ml-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={emotionWeeks} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-foreground/10" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={32} />
                        <Tooltip {...tooltipStyle} />
                        {EMOTIONS.map((e, i) => (
                          <Bar key={e} dataKey={e} stackId="e" fill={EMOTION_COLORS[e]} radius={i === EMOTIONS.length - 1 ? [6, 6, 0, 0] : 0} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-3">
                    {EMOTIONS.map((e) => (
                      <span key={e} className="flex items-center gap-1.5 text-[11px] text-muted-foreground capitalize">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: EMOTION_COLORS[e] }} />{e}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada analisis suara.</p>
              )}
            </Card>

            {/* Karakteristik suara per minggu */}
            <Card title="Karakteristik suara" icon={Mic2} subtitle="Rata-rata per minggu dari analisis suaramu.">
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-1 px-1 pb-1 mb-2">
                {(Object.keys(METRICS) as MetricKey[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setMetric(k)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                      metric === k ? "bg-[#076653] text-white" : "liquid-glass text-foreground"
                    }`}
                  >
                    <span className="relative z-10">{METRICS[k].label}</span>
                  </button>
                ))}
              </div>
              {voices.length ? (
                <div className="h-36 -ml-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={metricWeeks} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-foreground/10" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={40} domain={["auto", "auto"]} />
                      <Tooltip {...tooltipStyle} formatter={(v) => [`${v} ${METRICS[metric].unit}`, METRICS[metric].label]} />
                      <Line type="monotone" dataKey="value" stroke="#cc5833" strokeWidth={3} dot={{ r: 3 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada analisis suara.</p>
              )}
            </Card>

            {/* Riwayat analisis terakhir */}
            <div className="md:col-span-2">
              <Card title="Analisis suara terakhir" icon={Brain}>
                {recent.length ? (
                  <div className="divide-y divide-foreground/5">
                    {recent.map((v) => (
                      <div key={v.created_at} className="py-3 first:pt-0 last:pb-0 flex gap-3">
                        <span className="text-2xl" aria-hidden>{EMOTION_EMOJI[v.emotion_label ?? ""] ?? "🎙️"}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {v.mood_label ?? (v.emotion_label ? `Kesan ${v.emotion_label}` : "Analisis suara")}
                            </p>
                            <span className="text-[11px] text-muted-foreground shrink-0">
                              {new Date(v.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          {v.summary && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{v.summary}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button onClick={() => navigate("/voice")} className="text-sm text-[#076653] dark:text-[#E3EF26] font-semibold">
                    Rekam suara pertamamu →
                  </button>
                )}
              </Card>
            </div>
          </div>
        )}

        {/* Tindakan preventif */}
        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={ios.snappy}
          onClick={() => navigate("/medical-focus")}
          className="liquid-glass-card w-full rounded-[28px] p-5 flex items-center gap-4 text-left mt-5"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]">
            <Zap className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-foreground">Latihan fokus & napas</p>
            <p className="text-xs text-muted-foreground mt-0.5">Latihan singkat untuk menenangkan diri.</p>
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
        </motion.button>

        <p className="text-[11px] text-muted-foreground text-center px-6 pt-5 leading-relaxed">
          Skor ketahanan adalah indeks sederhana dari mood harian ({MOODS.map((m) => m.emoji).join(" ")}) dan kesan emosi
          suaramu, bukan ukuran klinis.
        </p>
      </div>
    </AppLayout>
  );
};

export default ResiliencePage;
