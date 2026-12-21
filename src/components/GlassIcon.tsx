import AmartaMascot, { type MascotMood } from "@/components/AmartaMascot";
import { useId, type ReactNode } from "react";

/**
 * Ikon "glowing frosted glass" (desain sendiri AMARTA): bentuk ikon dari kaca buram setengah
 * bening yang berwarna, berpendar lembut dengan warnanya sendiri, tepi putih bercahaya, dan
 * kilau di kiri atas. (Bola cahaya di belakang hanya dipakai ikon cuaca: matahari/bulan.)
 * Digambar dengan SVG agar tajam di semua ukuran.
 */
export type GlassIconKind = "flame" | "mic" | "chat" | "breath" | "chart" | "alert" | "heart" | "check";

export type Shape = { d: string; stroke?: number };

type FrostedProps = {
  uid: string;
  /** warna kaca & cahayanya [terang, gelap] */
  glow: [string, string];
  /** bentuk kaca (isi, atau garis tebal bila `stroke`) */
  front: Shape[];
  /** detail di atas kaca (titik, tanda seru, wajah, dll.) */
  glyph?: ReactNode;
  /** kekuatan warna di dalam kaca (0–1) */
  tint?: number;
  /**
   * Gradasi atas→bawah di seluruh ikon: bagian bawah berwarna penuh, makin ke atas makin bening
   * (kaca transparan). Nilainya rentang y [atas, bawah] dalam koordinat viewBox.
   */
  fadeY?: [number, number];
};

/** Kaca buram berwarna yang berpendar: cahaya warna di sekelilingnya, isi setengah bening, tepi putih bercahaya. */
export function Frosted({ uid, glow, front, glyph, tint = 0.36, fadeY }: FrostedProps) {
  const id = (s: string) => `${uid}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;
  const draw = (fill: string, extra?: Record<string, unknown>) =>
    front.map((s, i) =>
      s.stroke ? (
        <path key={i} d={s.d} fill="none" stroke={fill} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" {...extra} />
      ) : (
        <path key={i} d={s.d} fill={fill} {...extra} />
      ),
    );
  return (
    <>
      <defs>
        {fadeY ? (
          <>
            {/* atas bening → bawah hijau penuh, satu gradasi untuk seluruh ikon */}
            <linearGradient id={id("color")} gradientUnits="userSpaceOnUse" x1="0" y1={fadeY[0]} x2="0" y2={fadeY[1]}>
              <stop offset="0" stopColor={glow[0]} stopOpacity="0" />
              <stop offset="0.35" stopColor={glow[0]} stopOpacity="0.15" />
              <stop offset="0.7" stopColor={glow[1]} stopOpacity="0.75" />
              <stop offset="1" stopColor={glow[1]} stopOpacity="1" />
            </linearGradient>
            <linearGradient id={id("glowFade")} gradientUnits="userSpaceOnUse" x1="0" y1={fadeY[0]} x2="0" y2={fadeY[1]}>
              <stop offset="0" stopColor={glow[1]} stopOpacity="0.15" />
              <stop offset="1" stopColor={glow[1]} stopOpacity="1" />
            </linearGradient>
          </>
        ) : (
          <linearGradient id={id("color")} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor={glow[0]} />
            <stop offset="1" stopColor={glow[1]} />
          </linearGradient>
        )}
        <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.3" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.75" />
        </linearGradient>
        <mask id={id("mask")} maskUnits="userSpaceOnUse" x="-16" y="-16" width="96" height="96">
          {draw("#fff")}
        </mask>
        <filter id={id("glow")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id={id("soft")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      {/* cahaya berpendar dengan warna kacanya sendiri */}
      <g opacity="0.38" filter={url("glow")}>
        {draw(fadeY ? url("glowFade") : glow[1])}
      </g>

      {/* isi kaca buram berwarna */}
      <g mask={url("mask")}>
        <rect x="-16" y="-16" width="96" height="96" fill={url("color")} opacity={tint} />
        <rect x="-16" y="-16" width="96" height="96" fill={url("glass")} />
        {/* cahaya lembut di dalam kaca (kiri atas) & sedikit gelap di kanan bawah */}
        <ellipse cx="20" cy="17" rx="19" ry="11" transform="rotate(-30 20 17)" fill="#fff" opacity="0.4" filter={url("soft")} />
        <ellipse cx="46" cy="50" rx="20" ry="10" transform="rotate(-30 46 50)" fill={glow[1]} opacity="0.2" filter={url("soft")} />
      </g>

      {/* tepi kaca bercahaya */}
      {front.map((s, i) =>
        s.stroke ? (
          <path key={i} d={s.d} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.1" strokeLinecap="round" transform="translate(0 -1.3)" />
        ) : (
          <path key={i} d={s.d} fill="none" stroke={url("rim")} strokeWidth="1.1" />
        ),
      )}
      {glyph}
    </>
  );
}

const PATHS = {
  flame: "M30 7 C35 16 48 24 48 40 A18 18 0 0 1 12 40 C12 31 16.5 25 21.5 20 C21.5 26 24.5 30 28.5 31 C26.5 22 27.5 13.5 30 7 Z",
  micHead: "M21 17 A8.5 8.5 0 0 1 38 17 L38 33 A8.5 8.5 0 0 1 21 33 Z",
  chat: "M29 12 C42.3 12 51 20 51 30 C51 40 42.3 48 29 48 C26.6 48 24.3 47.7 22.2 47.2 L11.5 53.5 L14.4 43.4 C9.8 40.1 7 35.4 7 30 C7 20 15.7 12 29 12 Z",
  alert: "M25.6 12.5 a4 4 0 0 1 6.8 0 L51 46.5 a4 4 0 0 1 -3.4 6 H10.4 a4 4 0 0 1 -3.4 -6 Z",
  heart: "M29 54 C20 46.6 7 38.4 7 25.6 A11.8 11.8 0 0 1 29 19.8 A11.8 11.8 0 0 1 51 25.6 C51 38.4 38 46.6 29 54 Z",
  badge: "M29 10 A22 22 0 1 1 28.99 10 Z",
};
const bar = (x: number, top: number) => `M${x} ${top + 4} a4 4 0 0 1 4 -4 h3 a4 4 0 0 1 4 4 V52 a2 2 0 0 1 -2 2 h-7 a2 2 0 0 1 -2 -2 Z`;

const ICONS: Record<GlassIconKind, Omit<FrostedProps, "uid">> = {
  flame: {
    glow: ["#FFD66B", "#FF6A1F"],
    front: [{ d: PATHS.flame }],
    glyph: <path d="M30 33 C33 37 38 40 38 45 A8 8 0 0 1 22 45 C22 41 24 38.5 26.5 36.8 C27 39 28.3 40.2 30 40.6 C29.2 38 29.2 35.5 30 33 Z" fill="#fff" opacity="0.85" />,
  },
  mic: {
    glow: ["#8FF5C9", "#0FA37F"],
    front: [{ d: PATHS.micHead }, { d: "M14 31 v1.5 a15.5 15.5 0 0 0 31 0 V31", stroke: 4 }, { d: "M29.5 48 V54.5", stroke: 4 }, { d: "M22 55.5 H37", stroke: 4 }],
  },
  chat: {
    glow: ["#8FD1FF", "#2F7BF5"],
    front: [{ d: PATHS.chat }],
    glyph: (
      <>
        {[19, 29, 39].map((x) => (
          <circle key={x} cx={x} cy="30" r="3.1" fill="#fff" />
        ))}
      </>
    ),
  },
  breath: {
    glow: ["#97F5DF", "#12A58A"],
    front: [{ d: "M8 25 H36 a7.5 7.5 0 1 0 -7.5 -7.5", stroke: 6.5 }, { d: "M8 38 H45 a7.5 7.5 0 1 1 -7.5 7.5", stroke: 6.5 }],
  },
  chart: {
    glow: ["#E4F76A", "#3DBA5C"],
    front: [{ d: bar(9, 32) }, { d: bar(25, 20) }, { d: bar(41, 9) }],
  },
  alert: {
    glow: ["#FFCB6B", "#FF5B2E"],
    front: [{ d: PATHS.alert }],
    glyph: (
      <>
        <path d="M29 24 V37" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" />
        <circle cx="29" cy="45" r="2.8" fill="#fff" />
      </>
    ),
  },
  heart: {
    glow: ["#FFA9C4", "#FF3D71"],
    front: [{ d: PATHS.heart }],
  },
  check: {
    glow: ["#9CF5B6", "#1FAE5E"],
    front: [{ d: PATHS.badge }],
    glyph: <path d="M19 33 L26 40 L40 25.5" fill="none" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />,
  },
};

type Props = { kind: GlassIconKind; size?: number; className?: string; title?: string };

function Svg({ size, className, title, children }: { size: number; className?: string; title?: string; children: ReactNode }) {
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
      {children}
    </svg>
  );
}

export default function GlassIcon({ kind, size = 28, className, title }: Props) {
  const uid = `gi-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Svg size={size} className={className} title={title}>
      <Frosted uid={uid} {...ICONS[kind]} />
    </Svg>
  );
}

// ---------------------------------------------------------------- wajah mood
/** Urutan sama dengan MOODS di lib/insights: Senang, Biasa, Sedih, Cemas, Marah. */
const MOOD_STYLE: { glow: [string, string]; ink: string; face: (ink: string) => ReactNode }[] = [
  {
    glow: ["#FFE680", "#FFAA1F"],
    ink: "#7A4300",
    face: (ink) => (
      <>
        <path d="M20 29 q3 -4 6 0 M34 29 q3 -4 6 0" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M19.5 37 q10.5 12 21 0 Z" fill={ink} opacity="0.9" />
      </>
    ),
  },
  {
    glow: ["#FFF0B0", "#E0B24A"],
    ink: "#6B4E1A",
    face: (ink) => (
      <>
        <ellipse cx="23.5" cy="29" rx="2.4" ry="3.1" fill={ink} />
        <ellipse cx="36.5" cy="29" rx="2.4" ry="3.1" fill={ink} />
        <path d="M22.5 41 H37.5" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    glow: ["#A9D2FF", "#3D7FE0"],
    ink: "#173A73",
    face: (ink) => (
      <>
        <path d="M18.5 28 L25 25.5 M41.5 28 L35 25.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
        <ellipse cx="23.5" cy="32" rx="2.3" ry="3" fill={ink} />
        <ellipse cx="36.5" cy="32" rx="2.3" ry="3" fill={ink} />
        <path d="M22.5 44.5 q7.5 -6.5 15 0" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    glow: ["#CDBEFF", "#6E58D8"],
    ink: "#2A1F66",
    face: (ink) => (
      <>
        <path d="M18.5 26 q4 -3 7.5 -1 M41.5 26 q-4 -3 -7.5 -1" fill="none" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="23.5" cy="31.5" r="2.4" fill={ink} />
        <circle cx="36.5" cy="31.5" r="2.4" fill={ink} />
        <path d="M21.5 42.5 q2.3 -2.8 4.3 0 t4.3 0 t4.3 0 t4.3 0" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    glow: ["#FFAE8F", "#E5372B"],
    ink: "#5C1006",
    face: (ink) => (
      <>
        <path d="M18 25 L26 28.5 M42 25 L34 28.5" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="23.5" cy="32.5" rx="2.3" ry="2.8" fill={ink} />
        <ellipse cx="36.5" cy="32.5" rx="2.3" ry="2.8" fill={ink} />
        <path d="M22.5 45 q7.5 -5.5 15 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
];

const MASCOT_MOODS: MascotMood[] = ["senang", "biasa", "sedih", "cemas", "marah"];

/** Wajah mood (indeks MOODS: Senang, Biasa, Sedih, Cemas, Marah) memakai maskot AMARTA. */
export function GlassMood({ mood, size = 28, className, title }: { mood: number; size?: number; className?: string; title?: string }) {
  const kind = MASCOT_MOODS[Math.max(0, Math.min(MASCOT_MOODS.length - 1, mood))];
  return <AmartaMascot mood={kind} size={size} className={className} title={title} />;
}
