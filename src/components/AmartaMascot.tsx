import { useId } from "react";

/**
 * Maskot AMARTA "Nrimo": bola 3D mengkilap dengan tunas daun di kepala, mata besar, dan ekspresi
 * yang berubah sesuai mood. Desain orisinal AMARTA (SVG murni, tajam di ukuran apa pun).
 */
export type MascotMood = "senang" | "biasa" | "sedih" | "cemas" | "marah" | "tidur";

const PALETTE: Record<MascotMood, { light: string; mid: string; dark: string; glow: string }> = {
  senang: { light: "#C8F27A", mid: "#7FD35A", dark: "#3E9A3A", glow: "rgba(127,211,90,0.45)" },
  biasa: { light: "#FFF0A6", mid: "#F7CF4E", dark: "#D19A1E", glow: "rgba(247,207,78,0.45)" },
  sedih: { light: "#B9DBFF", mid: "#6FA8F2", dark: "#3A64C4", glow: "rgba(111,168,242,0.45)" },
  cemas: { light: "#E0C8FF", mid: "#A77CF0", dark: "#6A3FC2", glow: "rgba(167,124,240,0.45)" },
  marah: { light: "#FFC2A8", mid: "#F5805F", dark: "#C8432E", glow: "rgba(245,128,95,0.45)" },
  tidur: { light: "#C9B8FF", mid: "#8C6BE0", dark: "#4E3299", glow: "rgba(140,107,224,0.45)" },
};

type Props = { mood?: MascotMood; size?: number; className?: string; title?: string };

const AmartaMascot = ({ mood = "senang", size = 160, className, title }: Props) => {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `m${uid}${n}`;
  const c = PALETTE[mood];
  const ink = "#2A2F3A";

  // mata: [kelopak atas turun (0 = terbuka penuh .. 1 = tertutup), arah pupil]
  const lid = { senang: 0, biasa: 0.18, sedih: 0.3, cemas: 0, marah: 0.32, tidur: 1 }[mood];
  const pupilDy = { senang: 1, biasa: 2, sedih: 5, cemas: -1, marah: 2, tidur: 0 }[mood];
  const pupilR = mood === "cemas" ? 5.5 : 7.5;

  const brows: Record<MascotMood, string[]> = {
    senang: ["M58 70 Q68 63 78 67", "M122 67 Q132 63 142 70"],
    biasa: ["M58 68 L78 68", "M122 68 L142 68"],
    sedih: ["M58 73 Q68 68 78 63", "M122 63 Q132 68 142 73"],
    cemas: ["M58 70 Q68 60 79 64", "M121 64 Q132 60 142 70"],
    marah: ["M58 64 L80 74", "M120 74 L142 64"],
    tidur: ["M60 76 Q68 73 76 76", "M124 76 Q132 73 140 76"],
  };
  const mouth: Record<MascotMood, string> = {
    senang: "M80 124 Q100 142 120 124",
    biasa: "M86 128 L114 128",
    sedih: "M84 134 Q100 122 116 134",
    cemas: "M84 130 Q92 124 100 130 Q108 136 116 130",
    marah: "M84 134 Q100 124 116 134",
    tidur: "M94 128 Q100 132 106 128",
  };

  const Eye = ({ cx }: { cx: number }) => (
    <g>
      {mood === "tidur" ? (
        <path d={`M${cx - 12} 96 Q${cx} 104 ${cx + 12} 96`} stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
      ) : (
        <>
          <clipPath id={id(`eye${cx}`)}>
            <ellipse cx={cx} cy="96" rx="15" ry="17" />
          </clipPath>
          <ellipse cx={cx} cy="96" rx="15" ry="17" fill="white" />
          <g clipPath={`url(#${id(`eye${cx}`)})`}>
            <circle cx={cx + 1} cy={96 + pupilDy} r={pupilR} fill={ink} />
            <circle cx={cx + 3.5} cy={93 + pupilDy} r="2.2" fill="white" />
            {lid > 0 && <rect x={cx - 16} y={78} width="32" height={34 * lid} fill={c.mid} />}
            {lid > 0 && <path d={`M${cx - 16} ${79 + 34 * lid} L${cx + 16} ${79 + 34 * lid}`} stroke={ink} strokeWidth="3" />}
          </g>
        </>
      )}
    </g>
  );

  return (
    <svg viewBox="0 0 200 220" width={size} height={(size * 220) / 200} className={className} role="img" aria-label={title ?? `Maskot AMARTA ${mood}`}>
      <defs>
        <radialGradient id={id("body")} cx="38%" cy="30%" r="75%">
          <stop offset="0%" stopColor={c.light} />
          <stop offset="55%" stopColor={c.mid} />
          <stop offset="100%" stopColor={c.dark} />
        </radialGradient>
        <radialGradient id={id("rim")} cx="50%" cy="50%" r="50%">
          <stop offset="80%" stopColor="white" stopOpacity="0" />
          <stop offset="100%" stopColor="white" stopOpacity="0.35" />
        </radialGradient>
        <linearGradient id={id("leaf")} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#2F8F5B" />
          <stop offset="100%" stopColor="#9BE07A" />
        </linearGradient>
        <filter id={id("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      {/* bayangan & pendar di bawah */}
      <ellipse cx="100" cy="204" rx="56" ry="9" fill="rgba(0,0,0,0.16)" filter={`url(#${id("soft")})`} />
      <circle cx="100" cy="118" r="80" fill={c.glow} filter={`url(#${id("soft")})`} />

      {/* tunas daun */}
      <path d="M100 42 Q99 30 102 22" stroke="#2F8F5B" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M102 24 Q118 6 136 14 Q124 34 102 24 Z" fill={`url(#${id("leaf")})`} />
      <path d="M101 28 Q86 14 72 22 Q84 38 101 28 Z" fill={`url(#${id("leaf")})`} opacity="0.9" />
      <path d="M104 23 Q118 14 130 15" stroke="white" strokeOpacity="0.5" strokeWidth="1.6" fill="none" strokeLinecap="round" />

      {/* badan */}
      <circle cx="100" cy="112" r="74" fill={`url(#${id("body")})`} />
      <circle cx="100" cy="112" r="74" fill={`url(#${id("rim")})`} />
      {/* kilau */}
      <ellipse cx="72" cy="66" rx="24" ry="13" transform="rotate(-28 72 66)" fill="white" opacity="0.45" />
      <ellipse cx="62" cy="80" rx="5" ry="4" fill="white" opacity="0.5" />

      {/* pipi */}
      {mood !== "marah" && (
        <>
          <ellipse cx="58" cy="122" rx="11" ry="6" fill="#FF8FA3" opacity="0.35" />
          <ellipse cx="142" cy="122" rx="11" ry="6" fill="#FF8FA3" opacity="0.35" />
        </>
      )}

      {/* wajah */}
      {brows[mood].map((d, i) => (
        <path key={i} d={d} stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
      ))}
      <Eye cx={76} />
      <Eye cx={124} />
      <path d={mouth[mood]} stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {mood === "cemas" && <path d="M150 70 Q156 80 150 86 Q144 80 150 70 Z" fill="#9FD6FF" opacity="0.9" />}
      {mood === "tidur" && (
        <text x="150" y="58" fontSize="18" fontWeight="700" fill={c.dark} opacity="0.8" fontFamily="Inter, system-ui">z</text>
      )}
    </svg>
  );
};

export default AmartaMascot;
