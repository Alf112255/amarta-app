import { motion } from "framer-motion";
import { ChevronRight, Loader2, MapPin } from "lucide-react";
import { ios } from "@/lib/motion";
import { weatherKind, type WeatherState } from "@/lib/weather";
import GlassWeatherIcon from "@/components/GlassWeatherIcon";
import GlassIcon, { GlassMood } from "@/components/GlassIcon";

export type Ritual = { key: string; label: string; emoji: string; done: boolean; onClick?: () => void };

export type NrimoTrackerProps = {
  greeting: string; // mis. "Selamat pagi, Alifi"
  isNight: boolean;
  weather: WeatherState;
  onRequestWeather?: () => void;
  rituals: Ritual[];
  streak: number;
  todayMood: { mood: number; label: string } | null;
  lastVoice: { label: string; ago: string } | null;
  last7: (number | null)[]; // skor harian 0..100, urut lama -> baru
  message: string;
  onOpenTrends?: () => void;
};

const DAY_LETTERS = ["M", "S", "S", "R", "K", "J", "S"]; // Min..Sab

/** Lingkaran progres ritual harian */
const RitualRing = ({ done, total }: { done: number; total: number }) => {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <div className="relative w-[136px] h-[136px] shrink-0">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" stroke="rgba(255,255,255,0.22)" />
        <motion.circle
          cx="60" cy="60" r={r} fill="none" strokeWidth="10" strokeLinecap="round" stroke="url(#ritualGrad)"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ ...ios.smooth, delay: 0.15 }}
        />
        <defs>
          <linearGradient id="ritualGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E3EF26" />
            <stop offset="100%" stopColor="#4FB286" />
          </linearGradient>
        </defs>
      </svg>
      <div className="liquid-glass [--lg-bg:rgba(0,0,0,0.22)] [--lg-bg-2:rgba(0,0,0,0.1)] absolute inset-[18px] rounded-full flex flex-col items-center justify-center text-white">
        <span className="relative z-10 text-[28px] font-bold leading-none tracking-tight">
          {done}<span className="text-base font-semibold opacity-70">/{total}</span>
        </span>
        <span className="relative z-10 text-[10px] font-medium opacity-80 mt-1">ritual hari ini</span>
      </div>
    </div>
  );
};

/** Grafik garis mini 7 hari */
const Sparkline = ({ values, color = "#E3EF26" }: { values: (number | null)[]; color?: string }) => {
  const w = 280;
  const h = 44;
  const pts = values.map((v, i) => (v === null ? null : { x: (i / (values.length - 1)) * w, y: h - 6 - (v / 100) * (h - 12) }));
  const segments: string[] = [];
  let current = "";
  pts.forEach((p) => {
    if (!p) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
  });
  if (current) segments.push(current);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible" preserveAspectRatio="none">
      {segments.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      ))}
      {pts.map((p, i) =>
        p ? <circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4 : 2.5} fill={color} fillOpacity={i === pts.length - 1 ? 1 : 0.55} /> : null,
      )}
    </svg>
  );
};

/** Ikon 3D kaca untuk ritual harian (cadangan: emoji bawaan ritual). */
const RITUAL_ICON: Record<string, React.ReactNode> = {
  mood: <GlassMood mood={0} size={22} />,
  voice: <GlassIcon kind="mic" size={22} />,
  breath: <GlassIcon kind="breath" size={22} />,
  chat: <GlassIcon kind="chat" size={22} />,
};

const StatChip = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="liquid-glass [--lg-bg:rgba(0,0,0,0.2)] [--lg-bg-2:rgba(0,0,0,0.08)] rounded-2xl px-3 py-2 flex items-center gap-2.5 text-white min-w-0">
    <span className="relative z-10 leading-none shrink-0 flex">{icon}</span>
    <div className="relative z-10 min-w-0">
      <p className="text-[10px] uppercase tracking-wide opacity-85 leading-none">{label}</p>
      <p className="text-[12px] font-semibold leading-tight mt-1 truncate">{value}</p>
    </div>
  </div>
);

const NrimoTracker = (props: NrimoTrackerProps) => {
  const done = props.rituals.filter((r) => r.done).length;
  const today = new Date();
  const dayLetters = Array.from({ length: 7 }, (_, i) => DAY_LETTERS[(today.getDay() - 6 + i + 7) % 7]);

  return (
    <div className="flex flex-col gap-4">
    {/* Sorotan utama: kartu Nrimo Tracker bergambar (sapaan, cuaca, cincin ritual, statistik, pesan) */}
    <div
      className="text-legible rounded-[36px] flex flex-col p-5 relative overflow-hidden shadow-[0_20px_40px_-18px_rgba(7,102,83,0.45)] ring-1 ring-white/40 dark:ring-white/10"
      style={{ backgroundImage: "url('/nrimo-bg.jpg')", backgroundSize: "cover", backgroundPosition: "center" }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/25 to-black/50 pointer-events-none dark:from-black/45 dark:via-black/35 dark:to-black/60" />

      {/* Header: sapaan + cuaca */}
      <div className="relative z-10 flex justify-between items-start gap-3">
        <div className="min-w-0">
          <p className="text-white/85 text-[11px] font-medium drop-shadow-sm flex items-center gap-1">
            <GlassWeatherIcon kind={props.isNight ? "clear-night" : "clear-day"} size={16} /> {props.greeting}
          </p>
          <h2 className="text-white font-bold text-xl tracking-tight drop-shadow-md">Nrimo Tracker</h2>
        </div>
        {props.weather.status === "ready" ? (
          <div className="liquid-glass rounded-2xl pl-2 pr-3 py-1.5 flex items-center gap-1.5 [--lg-bg:rgba(0,0,0,0.18)] [--lg-bg-2:rgba(0,0,0,0.08)] shrink-0">
            <GlassWeatherIcon
              kind={weatherKind(props.weather.weather, props.isNight)}
              size={34}
              title={props.weather.weather.desc}
              className="relative z-10 -my-1.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.18)]"
            />
            <div className="text-left font-medium text-white relative z-10">
              <p className="text-[12px] leading-none font-semibold">{props.weather.weather.temp}°C</p>
              <p className="text-[10px] leading-none mt-1 opacity-90">{props.weather.weather.desc} · {props.weather.weather.place}</p>
            </div>
          </div>
        ) : props.weather.status === "unavailable" || !props.onRequestWeather ? null : (
          <motion.button
            whileTap={{ scale: 0.92 }}
            transition={ios.snappy}
            onClick={props.onRequestWeather}
            disabled={props.weather.status === "loading"}
            className="liquid-glass rounded-full px-3 py-2 flex items-center gap-1.5 text-white text-[11px] font-semibold [--lg-bg:rgba(0,0,0,0.18)] [--lg-bg-2:rgba(0,0,0,0.08)] shrink-0"
          >
            {props.weather.status === "loading" ? <Loader2 className="w-3.5 h-3.5 animate-spin relative z-10" /> : <MapPin className="w-3.5 h-3.5 relative z-10" />}
            <span className="relative z-10">Cuaca</span>
          </motion.button>
        )}
      </div>

      {/* Cincin ritual + statistik */}
      <div className="relative z-10 flex items-center gap-4 mt-5">
        <RitualRing done={done} total={props.rituals.length} />
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <StatChip icon={<GlassIcon kind="flame" size={24} />} label="Streak" value={props.streak ? `${props.streak} hari berturut-turut` : "Mulai hari ini"} />
          <StatChip icon={props.todayMood ? <GlassMood mood={props.todayMood.mood} size={24} /> : <GlassMood mood={1} size={24} className="opacity-60 grayscale-[40%]" />} label="Mood hari ini" value={props.todayMood?.label ?? "Belum dicatat"} />
          <StatChip icon={<GlassIcon kind="mic" size={24} />} label="Suara terakhir" value={props.lastVoice ? `${props.lastVoice.label} · ${props.lastVoice.ago}` : "Belum ada rekaman"} />
        </div>
      </div>

      {/* Pesan hari ini */}
      <motion.p
        key={props.message}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={ios.smooth}
        className="relative z-10 text-white text-[13px] font-medium leading-snug mt-4 drop-shadow-md"
      >
        {props.message}
      </motion.p>

    </div>

    {/* Di bawah kartu: ritual harian */}
    <section>
      <div className="flex items-baseline justify-between px-1 mb-2">
        <h3 className="text-[15px] font-bold tracking-tight text-foreground">Ritual hari ini</h3>
        <span className="text-[12px] font-semibold text-muted-foreground">{done}/{props.rituals.length} selesai</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {props.rituals.map((r) => (
          <motion.button
            key={r.key}
            whileTap={{ scale: 0.96 }}
            transition={ios.snappy}
            onClick={r.onClick}
            className={`rounded-[22px] px-3.5 py-3 flex items-center gap-2.5 text-left ${
              r.done ? "bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(7,102,83,0.6)]" : "liquid-glass-card text-foreground"
            }`}
          >
            <span className="relative z-10 w-7 h-7 flex items-center justify-center shrink-0">
              {r.done ? <GlassIcon kind="check" size={24} /> : (RITUAL_ICON[r.key] ?? <span className="text-base">{r.emoji}</span>)}
            </span>
            <span className="relative z-10 text-[13px] font-semibold leading-tight">{r.label}</span>
          </motion.button>
        ))}
      </div>
    </section>

    {/* Di bawah kartu: ketenangan 7 hari terakhir */}
    <motion.button
      whileTap={{ scale: 0.98 }}
      transition={ios.snappy}
      onClick={props.onOpenTrends}
      className="liquid-glass-card rounded-[24px] px-4 pt-3 pb-2.5 text-left text-foreground"
    >
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[13px] font-semibold">Ketenangan 7 hari terakhir</span>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="relative z-10 mt-1 text-primary dark:text-[#9FD8B8]">
        <Sparkline values={props.last7} color="currentColor" />
        <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
          {dayLetters.map((d, i) => (
            <span key={i} className={i === 6 ? "font-bold text-foreground" : ""}>{d}</span>
          ))}
        </div>
      </div>
    </motion.button>
    </div>
  );
};

export default NrimoTracker;
