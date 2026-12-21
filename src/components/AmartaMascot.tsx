import { useId } from "react";

/**
 * Maskot AMARTA: bola 3D lembut (gradasi matte, cahaya dari kiri atas, pendar warna di bawah),
 * mata putih besar dengan pupil gelap, alis & mulut garis tipis. Ekspresi mengikuti mood.
 * SVG murni, tajam di ukuran apa pun.
 */
export type MascotMood = "senang" | "biasa" | "sedih" | "cemas" | "marah" | "tidur";

const PALETTE: Record<MascotMood, { hi: string; mid: string; low: string; glow: string }> = {
  senang: { hi: "#C6F57E", mid: "#86DB45", low: "#4FA82B", glow: "rgba(120,214,70,0.55)" },
  biasa: { hi: "#FFF3A8", mid: "#F9D84A", low: "#E0A91C", glow: "rgba(249,216,74,0.55)" },
  sedih: { hi: "#BFE0FF", mid: "#70AEF5", low: "#3D72CF", glow: "rgba(112,174,245,0.55)" },
  cemas: { hi: "#D9C2FF", mid: "#A47AF0", low: "#6E45C9", glow: "rgba(164,122,240,0.55)" },
  marah: { hi: "#FFC4A6", mid: "#F7865E", low: "#D24E31", glow: "rgba(247,134,94,0.55)" },
  tidur: { hi: "#C7AEF7", mid: "#9466DB", low: "#5E36A8", glow: "rgba(148,102,219,0.55)" },
};

type Props = { mood?: MascotMood; size?: number; className?: string; title?: string };

const INK = "#1E2230";

const AmartaMascot = ({ mood = "senang", size = 160, className, title }: Props) => {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `m${uid}${n}`;
  const c = PALETTE[mood];

  // kelopak atas: 0 = terbuka penuh .. 1 = tertutup
  const lid = { senang: 0, biasa: 0.3, sedih: 0.35, cemas: 0, marah: 0.4, tidur: 0.55 }[mood];
  // arah pandang pupil
  const look = { senang: [0, 3], biasa: [0, 5], sedih: [0, 7], cemas: [2, -1], marah: [0, 5], tidur: [0, 7] }[mood];
  const pupilR = mood === "cemas" ? 7 : 10;

  const brows: Record<MascotMood, string[] | null> = {
    senang: null,
    biasa: ["M54 74 Q64 70 74 72", "M126 72 Q136 70 146 74"],
    sedih: ["M54 72 Q64 70 74 64", "M126 64 Q136 70 146 72"],
    cemas: ["M54 68 Q64 60 76 64", "M124 64 Q136 60 146 68"],
    marah: ["M54 64 Q66 66 76 74", "M124 74 Q134 66 146 64"],
    tidur: ["M50 76 Q60 68 72 70", "M128 70 Q140 68 150 76"],
  };
  const mouth: Record<MascotMood, string> = {
    senang: "M82 132 Q100 146 118 132",
    biasa: "M90 136 Q100 138 110 136",
    sedih: "M88 140 Q100 132 112 140",
    cemas: "M86 138 Q93 133 100 138 Q107 143 114 138",
    marah: "M88 140 Q100 133 112 140",
    tidur: "M92 140 Q100 135 108 140",
  };

  const Eye = ({ cx }: { cx: number }) => {
    const cy = 100;
    const rx = 19;
    const ry = 21;
    const top = cy - ry;
    const lidY = top + 2 * ry * lid;
    return (
      <g>
        <clipPath id={id(`e${cx}`)}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />
        </clipPath>
        {/* bayangan lembut di sekitar mata (cekungan) */}
        <ellipse cx={cx} cy={cy + 2} rx={rx + 3} ry={ry + 3} fill={c.low} opacity="0.25" />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="white" />
        <g clipPath={`url(#${id(`e${cx}`)})`}>
          {/* bayangan dalam di bagian atas bola mata */}
          <ellipse cx={cx} cy={top + 2} rx={rx} ry="8" fill="#C9CEDA" opacity="0.6" />
          <circle cx={cx + look[0]} cy={cy + look[1]} r={pupilR} fill={INK} />
          <circle cx={cx + look[0] - 3} cy={cy + look[1] - 4} r="2.6" fill="white" opacity="0.9" />
          {lid > 0 && (
            <>
              <rect x={cx - rx - 2} y={top - 2} width={2 * rx + 4} height={lidY - top + 2} fill={c.mid} />
              <rect x={cx - rx - 2} y={top - 2} width={2 * rx + 4} height={lidY - top + 2} fill={`url(#${id("lid")})`} />
            </>
          )}
        </g>
        {lid > 0 && <path d={`M${cx - rx + 1} ${lidY} Q${cx} ${lidY + 1.5} ${cx + rx - 1} ${lidY}`} stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />}
      </g>
    );
  };

  return (
    <svg viewBox="0 0 200 210" width={size} height={(size * 210) / 200} className={className} role="img" aria-label={title ?? `Maskot AMARTA ${mood}`}>
      <defs>
        <radialGradient id={id("body")} cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor={c.hi} />
          <stop offset="50%" stopColor={c.mid} />
          <stop offset="100%" stopColor={c.low} />
        </radialGradient>
        {/* pantulan cahaya lembut di sisi bawah (rim light) */}
        <radialGradient id={id("rim")} cx="50%" cy="100%" r="60%">
          <stop offset="0%" stopColor="white" stopOpacity="0.12" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("lid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.hi} stopOpacity="0.5" />
          <stop offset="100%" stopColor={c.low} stopOpacity="0.15" />
        </linearGradient>
        <filter id={id("blur")} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>

      {/* pendar warna di bawah bola */}
      <ellipse cx="100" cy="182" rx="62" ry="16" fill={c.glow} filter={`url(#${id("blur")})`} />

      {/* badan */}
      <circle cx="100" cy="104" r="80" fill={`url(#${id("body")})`} />
      <circle cx="100" cy="104" r="80" fill={`url(#${id("rim")})`} />
      {/* kilau lembut kiri atas */}
      <ellipse cx="68" cy="54" rx="26" ry="14" transform="rotate(-30 68 54)" fill="white" opacity="0.22" filter={`url(#${id("blur")})`} />

      {/* wajah */}
      {brows[mood]?.map((d, i) => <path key={i} d={d} stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />)}
      <Eye cx={74} />
      <Eye cx={126} />
      <path d={mouth[mood]} stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {mood === "cemas" && <path d="M158 74 Q164 84 158 90 Q152 84 158 74 Z" fill="#BEE6FF" opacity="0.95" />}
    </svg>
  );
};

export default AmartaMascot;
