import { useId } from "react";

/**
 * Ikon cuaca 3D bergaya kaca (desain sendiri AMARTA): matahari jingga mengkilap dengan cahaya
 * lembut, awan kaca buram (frosted) yang membiaskan matahari di belakangnya, bulan sabit,
 * tetes hujan, petir, salju, dan kabut. Semua digambar dengan SVG sehingga tajam di semua ukuran.
 */
export type WeatherKind =
  | "clear-day"
  | "clear-night"
  | "partly-day"
  | "partly-night"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "storm"
  | "snow";

// ---------------------------------------------------------------- bentuk awan dari 3 lingkaran
type Circle = { x: number; y: number; r: number };

/** Titik potong atas dua lingkaran (y terkecil). */
function upperIntersection(a: Circle, b: Circle): [number, number] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const l = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a.r * a.r - l * l));
  const mx = a.x + (l * dx) / d;
  const my = a.y + (l * dy) / d;
  const p1: [number, number] = [mx + (h * dy) / d, my - (h * dx) / d];
  const p2: [number, number] = [mx - (h * dy) / d, my + (h * dx) / d];
  return p1[1] < p2[1] ? p1 : p2;
}

const angle = (c: Circle, p: [number, number]) => Math.atan2(p[1] - c.y, p[0] - c.x);
const fmt = (n: number) => +n.toFixed(2);

/** Jalur awan: busur lingkaran kiri, atas, kanan, lalu garis dasar datar. */
function cloudPath(c1: Circle, c2: Circle, c3: Circle): string {
  const base = Math.max(c1.y + c1.r, c3.y + c3.r);
  const start: [number, number] = [c1.x, c1.y + c1.r];
  const end: [number, number] = [c3.x, c3.y + c3.r];
  const i12 = upperIntersection(c1, c2);
  const i23 = upperIntersection(c2, c3);
  const arc = (c: Circle, from: [number, number], to: [number, number]) => {
    let span = angle(c, to) - angle(c, from);
    while (span <= 0) span += Math.PI * 2; // searah jarum jam (sumbu y ke bawah)
    return `A${c.r} ${c.r} 0 ${span > Math.PI ? 1 : 0} 1 ${fmt(to[0])} ${fmt(to[1])}`;
  };
  return [
    `M${fmt(start[0])} ${fmt(base)}`,
    `L${fmt(start[0])} ${fmt(start[1])}`,
    arc(c1, start, i12),
    arc(c2, i12, i23),
    arc(c3, i23, end),
    `L${fmt(end[0])} ${fmt(base)}`,
    "Z",
  ].join(" ");
}

const CLOUD = cloudPath({ x: 21, y: 41, r: 9 }, { x: 33, y: 31, r: 12.5 }, { x: 45, y: 40, r: 10 });

const GLOW: Partial<Record<WeatherKind, [string, string]>> = {
  cloudy: ["#D3E1EE", "#7F9BB8"],
  fog: ["#DCE5EE", "#93A7BC"],
  drizzle: ["#B4E0FF", "#4FA3F5"],
  rain: ["#93CCFF", "#2F7BF5"],
  storm: ["#C9BCFF", "#6E58D8"],
  snow: ["#E2F3FF", "#86BFEF"],
};

// ---------------------------------------------------------------- komponen
type Props = { kind: WeatherKind; size?: number; className?: string; title?: string };

export default function GlassWeatherIcon({ kind, size = 32, className, title }: Props) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (s: string) => `gw-${raw}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;

  const hasCloud = kind !== "clear-day" && kind !== "clear-night";
  const precip = kind === "drizzle" || kind === "rain" || kind === "storm" || kind === "snow" || kind === "fog";
  const sunBehind = kind === "partly-day";
  const moonBehind = kind === "partly-night";
  // awan naik sedikit bila ada hujan/salju/kabut di bawahnya
  const cloudShift = precip ? -7 : 0;

  // posisi matahari/bulan: tengah bila sendiri, kanan atas bila di belakang awan
  const orb = hasCloud ? { x: 41, y: 21, r: 12 } : { x: 32, y: 32, r: 16.5 };
  // warna awan (berpendar) bila tidak ada matahari/bulan di belakangnya
  const glow = GLOW[kind];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ overflow: "visible" }}
    >
      {title && <title>{title}</title>}
      <defs>
        {/* Matahari */}
        <radialGradient id={id("sun")} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#FFF3B0" />
          <stop offset="0.38" stopColor="#FFC83D" />
          <stop offset="0.8" stopColor="#FF9A1F" />
          <stop offset="1" stopColor="#F07A12" />
        </radialGradient>
        <radialGradient id={id("sunGlow")}>
          <stop offset="0.45" stopColor="#FFB547" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
        {/* Bulan */}
        <radialGradient id={id("moon")} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFBEA" />
          <stop offset="0.6" stopColor="#F9E2A6" />
          <stop offset="1" stopColor="#E9BE6A" />
        </radialGradient>
        <radialGradient id={id("moonGlow")}>
          <stop offset="0.5" stopColor="#FFE9B0" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FFE9B0" stopOpacity="0" />
        </radialGradient>
        <mask id={id("crescent")}>
          <rect x="0" y="0" width="64" height="64" fill="white" />
          <circle cx={orb.x + orb.r * 0.55} cy={orb.y - orb.r * 0.4} r={orb.r * 0.92} fill="black" />
        </mask>
        {/* Awan kaca */}
        <linearGradient id={id("cloud")} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.66" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0.3" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.14" />
        </linearGradient>
        {glow && (
          <radialGradient id={id("glowOrb")} cx="0.3" cy="0.25" r="0.9">
            <stop offset="0" stopColor={glow[0]} />
            <stop offset="1" stopColor={glow[1]} />
          </radialGradient>
        )}
        <linearGradient id={id("cloudRim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.7" />
        </linearGradient>
        <filter id={id("glowBlur")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <clipPath id={id("cloudClip")}>
          <path d={CLOUD} />
        </clipPath>
        <filter id={id("frost")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.6" />
        </filter>
        <filter id={id("soft")} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={id("shadow")} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.4" floodColor="#1D3B53" floodOpacity="0.22" />
        </filter>
        {/* Tetes hujan */}
        <linearGradient id={id("drop")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B9E2FF" />
          <stop offset="1" stopColor="#3D8BFF" />
        </linearGradient>
        {/* Petir */}
        <linearGradient id={id("bolt")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF0A0" />
          <stop offset="1" stopColor="#FFB020" />
        </linearGradient>
      </defs>

      {/* ---------- matahari / bulan ---------- */}
      {(kind === "clear-day" || sunBehind) && (
        <g>
          <circle cx={orb.x} cy={orb.y} r={orb.r * 1.75} fill={url("sunGlow")} />
          <circle cx={orb.x} cy={orb.y} r={orb.r} fill={url("sun")} />
          {/* bayangan tepi agar terasa bulat */}
          <circle cx={orb.x} cy={orb.y} r={orb.r - 0.4} fill="none" stroke="#C85A00" strokeOpacity="0.18" strokeWidth="1.2" />
          {/* kilau */}
          <ellipse
            cx={orb.x - orb.r * 0.36}
            cy={orb.y - orb.r * 0.42}
            rx={orb.r * 0.38}
            ry={orb.r * 0.24}
            transform={`rotate(-32 ${orb.x - orb.r * 0.36} ${orb.y - orb.r * 0.42})`}
            fill="#FFFFFF"
            opacity="0.75"
            filter={url("soft")}
          />
        </g>
      )}
      {(kind === "clear-night" || moonBehind) && (
        <g>
          <circle cx={orb.x} cy={orb.y} r={orb.r * 1.5} fill={url("moonGlow")} />
          <g mask={url("crescent")}>
            <circle cx={orb.x} cy={orb.y} r={orb.r} fill={url("moon")} />
            <circle cx={orb.x - orb.r * 0.35} cy={orb.y + orb.r * 0.25} r={orb.r * 0.13} fill="#D9A94F" opacity="0.35" />
            <circle cx={orb.x - orb.r * 0.05} cy={orb.y + orb.r * 0.55} r={orb.r * 0.08} fill="#D9A94F" opacity="0.3" />
          </g>
          <ellipse
            cx={orb.x - orb.r * 0.45}
            cy={orb.y - orb.r * 0.2}
            rx={orb.r * 0.18}
            ry={orb.r * 0.36}
            fill="#FFFFFF"
            opacity="0.55"
            filter={url("soft")}
          />
        </g>
      )}

      {/* tanpa matahari/bulan: awan sendiri berpendar lembut dengan warna cuacanya */}
      {glow && (
        <g transform={`translate(0 ${cloudShift})`} opacity="0.38" filter={url("glowBlur")}>
          <path d={CLOUD} fill={glow[1]} />
        </g>
      )}

      {/* ---------- awan (kaca buram) ---------- */}
      {hasCloud && (
        <g transform={`translate(0 ${cloudShift})`}>
          <g opacity="0.16" transform="translate(0 2.2)" filter={url("soft")}>
            <path d={CLOUD} fill="#0B2A26" />
          </g>
          {/* matahari/bulan di belakang tampak kabur menembus kaca; tanpa itu, kaca diberi warna cuacanya */}
          <g clipPath={url("cloudClip")}>
            {sunBehind || moonBehind ? (
              <circle cx={orb.x} cy={orb.y} r={orb.r * 1.15} fill={sunBehind ? url("sun") : url("moon")} opacity="0.95" filter={url("frost")} />
            ) : (
              glow && <rect x="0" y="0" width="64" height="64" fill={url("glowOrb")} opacity="0.38" />
            )}
          </g>
          <path d={CLOUD} fill={url("cloud")} />
          {/* kilau kiri atas & tepi kaca bercahaya */}
          <g clipPath={url("cloudClip")}>
            <ellipse cx="22" cy="30" rx="14" ry="7" transform="rotate(-25 22 30)" fill="#fff" opacity="0.35" filter={url("soft")} />
          </g>
          <path d={CLOUD} fill="none" stroke={url("cloudRim")} strokeWidth="1.1" />
        </g>
      )}

      {/* ---------- presipitasi ---------- */}
      {(kind === "rain" || kind === "drizzle" || kind === "storm") &&
        (kind === "drizzle" ? [24, 40] : [22, 32, 42]).map((x, i) => (
          <g key={x} transform={`translate(${x} ${49 + (i % 2) * 3}) rotate(14)`}>
            <path d="M0 -5 C2.6 -1 3.6 1.2 3.6 2.6 a3.6 3.6 0 0 1 -7.2 0 C-3.6 1.2 -2.6 -1 0 -5 Z" fill={url("drop")} />
            <ellipse cx="-1.2" cy="1.6" rx="0.9" ry="1.4" fill="#FFFFFF" opacity="0.7" />
          </g>
        ))}
      {kind === "storm" && (
        <g filter={url("shadow")}>
          <path d="M33 41 L25 54 L31.5 54 L28 63 L39.5 48.5 L33 48.5 L36.5 41 Z" fill={url("bolt")} stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="0.6" />
        </g>
      )}
      {kind === "snow" &&
        [
          [22, 50],
          [32, 55],
          [42, 50],
          [27, 59],
          [38, 60],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="2.6" fill="#FFFFFF" opacity="0.5" filter={url("soft")} />
            <circle cx={x} cy={y} r="1.6" fill="#FFFFFF" />
          </g>
        ))}
      {kind === "fog" &&
        [
          [14, 49, 36],
          [20, 55, 32],
        ].map(([x, y, w]) => (
          <rect key={y} x={x} y={y} width={w} height="3.6" rx="1.8" fill={url("cloud")} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="0.5" filter={url("shadow")} />
        ))}
    </svg>
  );
}
