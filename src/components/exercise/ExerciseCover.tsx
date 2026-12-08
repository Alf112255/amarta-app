import type { Exercise } from "@/lib/exercises";

/**
 * Ilustrasi cover latihan (SVG, tanpa gambar eksternal).
 * Animasi halus memakai transform/opacity agar ringan; berhenti otomatis bila pengguna
 * memilih "kurangi gerakan" (lihat .ex-anim di index.css).
 */
const ExerciseCover = ({ exercise, className = "" }: { exercise: Exercise; className?: string }) => {
  const { from, to, accent } = exercise.theme;
  const gid = `ex-${exercise.id}`;
  return (
    <svg viewBox="0 0 320 200" className={`w-full h-full block ${className}`} role="img" aria-label={`Ilustrasi ${exercise.title}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${gid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
        <radialGradient id={`${gid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.55" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gid}-sheen`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.22" />
          <stop offset="60%" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#${gid}-bg)`} />
      {/* gumpalan cahaya lembut */}
      <circle cx="40" cy="20" r="90" fill="white" opacity="0.06" />
      <circle cx="300" cy="190" r="110" fill="black" opacity="0.12" />

      {exercise.id === "box" && <BoxArt gid={gid} accent={accent} />}
      {exercise.id === "478" && <NightArt gid={gid} accent={accent} />}
      {exercise.id === "grounding" && <SunriseArt gid={gid} accent={accent} />}
      {exercise.id === "bodyscan" && <BodyArt gid={gid} accent={accent} />}

      <rect width="320" height="200" fill={`url(#${gid}-sheen)`} />
    </svg>
  );
};

// ------------------------------------------------------------------ Pernapasan Kotak
const BoxArt = ({ gid, accent }: { gid: string; accent: string }) => {
  const path = "M120 50 H200 Q210 50 210 60 V140 Q210 150 200 150 H120 Q110 150 110 140 V60 Q110 50 120 50 Z";
  return (
    <g>
      <circle cx="160" cy="100" r="78" fill={`url(#${gid}-glow)`} />
      <path d={path} fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="3" strokeLinejoin="round" />
      <circle className="ex-anim ex-breathe" cx="160" cy="100" r="26" fill="white" fillOpacity="0.18" stroke="white" strokeOpacity="0.5" strokeWidth="1.5" style={{ transformOrigin: "160px 100px" }} />
      <circle cx="160" cy="100" r="9" fill={accent} opacity="0.9" />
      {[["160", "42"], ["220", "104"], ["160", "166"], ["100", "104"]].map(([x, y], i) => (
        <text key={i} x={x} y={y} textAnchor="middle" fontSize="11" fontWeight="700" fill="white" opacity="0.7">4</text>
      ))}
      <circle r="7" fill={accent}>
        <animateMotion dur="16s" repeatCount="indefinite" path={path} />
      </circle>
      <circle r="14" fill={accent} opacity="0.3">
        <animateMotion dur="16s" repeatCount="indefinite" path={path} />
      </circle>
    </g>
  );
};

// ------------------------------------------------------------------ Napas 4-7-8 (malam)
const NightArt = ({ gid, accent }: { gid: string; accent: string }) => (
  <g>
    <circle cx="236" cy="62" r="60" fill={`url(#${gid}-glow)`} />
    {/* bulan sabit (dipotong dengan mask agar latar tetap terlihat) */}
    <mask id={`${gid}-moon`}>
      <circle cx="236" cy="62" r="26" fill="white" />
      <circle cx="249" cy="53" r="23" fill="black" />
    </mask>
    <circle cx="236" cy="62" r="26" fill={accent} mask={`url(#${gid}-moon)`} />
    {/* bintang */}
    {[[60, 40, 1.8, 0], [100, 70, 1.2, 1.2], [150, 30, 1.6, 0.6], [190, 90, 1, 2], [40, 100, 1.3, 1.6], [280, 120, 1.4, 0.3], [130, 110, 1, 2.4]].map(([x, y, r, d], i) => (
      <circle key={i} className="ex-anim ex-twinkle" cx={x} cy={y} r={r} fill="white" style={{ animationDelay: `${d}s` }} />
    ))}
    {/* gelombang napas */}
    {[0, 1, 2].map((i) => (
      <path
        key={i}
        className="ex-anim ex-drift"
        d={`M-40 ${150 + i * 14} C 20 ${136 + i * 14}, 60 ${164 + i * 14}, 120 ${150 + i * 14} S 220 ${136 + i * 14}, 280 ${150 + i * 14} S 380 ${164 + i * 14}, 400 ${150 + i * 14}`}
        fill="none"
        stroke="white"
        strokeOpacity={0.35 - i * 0.08}
        strokeWidth="2.5"
        style={{ animationDelay: `${i * 0.8}s` }}
      />
    ))}
    <text x="40" y="70" fontSize="30" fontWeight="800" fill="white" opacity="0.16" letterSpacing="6">4·7·8</text>
  </g>
);

// ------------------------------------------------------------------ Grounding (matahari terbit)
const SunriseArt = ({ gid, accent }: { gid: string; accent: string }) => (
  <g>
    <circle cx="160" cy="128" r="90" fill={`url(#${gid}-glow)`} />
    <circle className="ex-anim ex-rise" cx="160" cy="128" r="38" fill={accent} opacity="0.95" style={{ transformOrigin: "160px 128px" }} />
    {/* sinar */}
    {Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + (i * Math.PI) / 8;
      return <line key={i} x1={160 + Math.cos(a) * 48} y1={128 + Math.sin(a) * 48} x2={160 + Math.cos(a) * 60} y2={128 + Math.sin(a) * 60} stroke={accent} strokeWidth="3" strokeLinecap="round" opacity="0.6" />;
    })}
    {/* bukit */}
    <path d="M0 150 Q 80 118 160 142 T 320 132 V200 H0 Z" fill="#5A2A10" opacity="0.55" />
    <path d="M0 168 Q 100 140 200 164 T 320 158 V200 H0 Z" fill="#3E1C0A" opacity="0.7" />
    {/* langkah 5-4-3-2-1 */}
    {[5, 4, 3, 2, 1].map((n, i) => {
      const x = 46 + i * 57;
      const y = 186 - [0, 6, 10, 6, 0][i];
      return (
        <g key={n}>
          <circle cx={x} cy={y - 8} r={13 - i * 1.2} fill="white" fillOpacity="0.92" />
          <text x={x} y={y - 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#7A3412">{n}</text>
        </g>
      );
    })}
  </g>
);

// ------------------------------------------------------------------ Pemindaian Tubuh
const BodyArt = ({ gid, accent }: { gid: string; accent: string }) => (
  <g>
    <defs>
      <clipPath id={`${gid}-body`}>
        <BodyShape />
      </clipPath>
      <linearGradient id={`${gid}-band`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={accent} stopOpacity="0" />
        <stop offset="50%" stopColor={accent} stopOpacity="0.95" />
        <stop offset="100%" stopColor={accent} stopOpacity="0" />
      </linearGradient>
    </defs>
    <circle cx="160" cy="100" r="86" fill={`url(#${gid}-glow)`} />
    {[70, 56].map((r, i) => (
      <circle key={r} className="ex-anim ex-breathe" cx="160" cy="100" r={r} fill="none" stroke="white" strokeOpacity={0.14 + i * 0.06} strokeWidth="1.5" style={{ transformOrigin: "160px 100px", animationDelay: `${i * 1.5}s` }} />
    ))}
    <g fill="white" fillOpacity="0.28">
      <BodyShape />
    </g>
    <g clipPath={`url(#${gid}-body)`}>
      <rect className="ex-anim ex-scan" x="100" y="20" width="120" height="34" fill={`url(#${gid}-band)`} />
    </g>
  </g>
);

/** Siluet tubuh sederhana, berpusat di (160, 100) */
export const BodyShape = () => (
  <>
    <circle cx="160" cy="40" r="15" />
    <rect x="154" y="53" width="12" height="9" rx="4" />
    <rect x="138" y="60" width="44" height="62" rx="20" />
    <rect x="122" y="64" width="13" height="56" rx="6.5" />
    <rect x="185" y="64" width="13" height="56" rx="6.5" />
    <rect x="141" y="112" width="17" height="70" rx="8.5" />
    <rect x="162" y="112" width="17" height="70" rx="8.5" />
  </>
);

export default ExerciseCover;
