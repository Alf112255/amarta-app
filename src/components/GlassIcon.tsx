import { useId, type ReactNode } from "react";

/**
 * Ikon 3D bergaya kaca (desain sendiri AMARTA), satu bahasa visual dengan GlassWeatherIcon:
 * bentuk mengkilap dengan cahaya dari kiri atas, kilau lembut, tepi dalam bercahaya,
 * dan bayangan halus. Digambar dengan SVG agar tajam di semua ukuran.
 */
export type GlassIconKind = "flame" | "mic" | "chat" | "breath" | "chart" | "alert" | "heart" | "check";

type Stops = [string, string, string];

/** Bentuk mengkilap: isi gradien + tepi dalam bercahaya + kilau, dipotong sesuai bentuk. */
function Glossy({ uid, name, d, colors, shine = 0.7, rim = 0.85, children }: { uid: string; name: string; d: string; colors: Stops; shine?: number; rim?: number; children?: ReactNode }) {
  const g = `${uid}-${name}-g`;
  const c = `${uid}-${name}-c`;
  return (
    <g>
      <defs>
        <linearGradient id={g} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="0.5" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </linearGradient>
        <clipPath id={c}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={`url(#${g})`} filter={`url(#${uid}-shadow)`} />
      <g clipPath={`url(#${c})`}>
        {/* bayangan bawah-kanan agar terasa bervolume */}
        <path d={d} fill="none" stroke="#000" strokeOpacity="0.14" strokeWidth="5" transform="translate(-1.6 -2.2)" filter={`url(#${uid}-soft)`} />
        {/* tepi atas-kiri bercahaya */}
        <path d={d} fill="none" stroke="#fff" strokeOpacity={rim} strokeWidth="2" transform="translate(0.7 1)" />
        {/* kilau */}
        <ellipse cx="22" cy="16" rx="16" ry="9" transform="rotate(-28 22 16)" fill="#fff" opacity={shine * 0.55} filter={`url(#${uid}-soft)`} />
        {children}
      </g>
      <path d={d} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.6" />
    </g>
  );
}

function Defs({ uid }: { uid: string }) {
  return (
    <defs>
      <filter id={`${uid}-shadow`} x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="2.4" stdDeviation="2.2" floodColor="#0B2A26" floodOpacity="0.22" />
      </filter>
      <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="1.6" />
      </filter>
    </defs>
  );
}

const PATHS = {
  flame:
    "M32 5 C37 14 50 22 50 38.5 A18 18 0 0 1 14 38.5 C14 29.5 18.5 23.5 23.5 18.5 C23.5 24.5 26.5 28.5 30.5 29.5 C28.5 20.5 29.5 12 32 5 Z",
  flameCore: "M32 31 C35 35.5 41 39 41 45 A9 9 0 0 1 23 45 C23 40.5 25.5 37.5 28 35.5 C28.5 38 30 39.5 32 40 C31 37 31 34 32 31 Z",
  micHead: "M24 15 A8 8 0 0 1 40 15 L40 31 A8 8 0 0 1 24 31 Z",
  chat: "M32 9 C46.4 9 56 17.6 56 28.5 C56 39.4 46.4 48 32 48 C29.4 48 26.9 47.7 24.6 47.2 L13 54.5 L16.2 43.2 C11 39.6 8 34.4 8 28.5 C8 17.6 17.6 9 32 9 Z",
  alert: "M28.5 9.5 a4 4 0 0 1 7 0 L56 46.5 a4 4 0 0 1 -3.5 6 H11.5 a4 4 0 0 1 -3.5 -6 Z",
  heart: "M32 54 C22 46 8 37 8 23.5 A12.5 12.5 0 0 1 32 17.5 A12.5 12.5 0 0 1 56 23.5 C56 37 42 46 32 54 Z",
  circle: "M32 8 A24 24 0 1 1 31.99 8 Z",
};

const bar = (x: number, top: number) => `M${x} ${top + 4} a4 4 0 0 1 4 -4 h4 a4 4 0 0 1 4 4 V52 a2 2 0 0 1 -2 2 h-8 a2 2 0 0 1 -2 -2 Z`;

type Props = { kind: GlassIconKind; size?: number; className?: string; title?: string };

export default function GlassIcon({ kind, size = 28, className, title }: Props) {
  const uid = `gi-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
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
      <Defs uid={uid} />
      {kind === "flame" && (
        <>
          <Glossy uid={uid} name="f" d={PATHS.flame} colors={["#FFD45C", "#FF8A1F", "#F0461C"]} />
          <path d={PATHS.flameCore} fill="#FFF3B8" opacity="0.92" filter={`url(#${uid}-soft)`} />
          <path d={PATHS.flameCore} fill="#FFE27A" opacity="0.8" />
        </>
      )}
      {kind === "mic" && (
        <>
          <path d="M17 29 v2 a15 15 0 0 0 30 0 v-2" fill="none" stroke="#7FD3B8" strokeWidth="3.4" strokeLinecap="round" opacity="0.95" filter={`url(#${uid}-shadow)`} />
          <path d="M32 46 V53 M25 55 H39" stroke="#7FD3B8" strokeWidth="3.4" strokeLinecap="round" filter={`url(#${uid}-shadow)`} />
          <Glossy uid={uid} name="m" d={PATHS.micHead} colors={["#8EF0C9", "#19B38A", "#0A7A62"]}>
            {[19, 24, 29].map((y) => (
              <path key={y} d={`M27 ${y} H37`} stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
            ))}
          </Glossy>
        </>
      )}
      {kind === "chat" && (
        <Glossy uid={uid} name="c" d={PATHS.chat} colors={["#9AD8FF", "#3C9BF5", "#2563C9"]}>
          {[21, 32, 43].map((x) => (
            <circle key={x} cx={x} cy="29" r="3.3" fill="#fff" opacity="0.95" />
          ))}
        </Glossy>
      )}
      {kind === "breath" && (
        <g filter={`url(#${uid}-shadow)`}>
          <defs>
            <linearGradient id={`${uid}-w`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#B6F5E4" />
              <stop offset="0.55" stopColor="#3CC9A6" />
              <stop offset="1" stopColor="#14917A" />
            </linearGradient>
          </defs>
          {[
            "M8 24 H38 a8 8 0 1 0 -8 -8",
            "M8 37 H48 a8 8 0 1 1 -8 8",
          ].map((d) => (
            <g key={d}>
              <path d={d} fill="none" stroke={`url(#${uid}-w)`} strokeWidth="7" strokeLinecap="round" />
              <path d={d} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" transform="translate(0 -1.6)" />
            </g>
          ))}
        </g>
      )}
      {kind === "chart" && (
        <>
          <Glossy uid={uid} name="b1" d={bar(8, 30)} colors={["#B9F3D2", "#34C17C", "#13895A"]} shine={0.5} />
          <Glossy uid={uid} name="b2" d={bar(26, 18)} colors={["#C7F59B", "#7BCB2C", "#4E9A12"]} shine={0.5} />
          <Glossy uid={uid} name="b3" d={bar(44, 8)} colors={["#F4FB9A", "#D9E62A", "#9FAE10"]} shine={0.5} />
        </>
      )}
      {kind === "alert" && (
        <Glossy uid={uid} name="a" d={PATHS.alert} colors={["#FFD38A", "#FF9446", "#E2512B"]}>
          <path d="M32 22 V36" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="44.5" r="3" fill="#fff" />
        </Glossy>
      )}
      {kind === "heart" && <Glossy uid={uid} name="h" d={PATHS.heart} colors={["#FFB3C7", "#FF5A82", "#E0245E"]} />}
      {kind === "check" && (
        <Glossy uid={uid} name="k" d={PATHS.circle} colors={["#B6F5C9", "#2FBF71", "#13894E"]}>
          <path d="M21 33 L28.5 40.5 L43 25.5" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </Glossy>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- wajah mood 3D
/** Urutan sama dengan MOODS di lib/insights: Senang, Biasa, Sedih, Cemas, Marah. */
const MOOD_STYLE: { colors: Stops; face: ReactNode }[] = [
  {
    colors: ["#FFF2A6", "#FFC93A", "#F29A16"],
    face: (
      <>
        <path d="M22 27 q3 -4 6 0 M36 27 q3 -4 6 0" fill="none" stroke="#5A3410" strokeWidth="3" strokeLinecap="round" />
        <path d="M21 36 q11 13 22 0 Z" fill="#7A3A12" />
        <path d="M25 40.5 q7 4 14 0" fill="none" stroke="#FF8C7A" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="18" cy="35" rx="3.5" ry="2.2" fill="#FF8A6B" opacity="0.45" />
        <ellipse cx="46" cy="35" rx="3.5" ry="2.2" fill="#FF8A6B" opacity="0.45" />
      </>
    ),
  },
  {
    colors: ["#FFF6C8", "#F6D77A", "#D9AE45"],
    face: (
      <>
        <ellipse cx="25" cy="27" rx="2.6" ry="3.4" fill="#5A3E1A" />
        <ellipse cx="39" cy="27" rx="2.6" ry="3.4" fill="#5A3E1A" />
        <path d="M24 40 H40" stroke="#5A3E1A" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    colors: ["#CFE7FF", "#7EB6F5", "#3F7BD6"],
    face: (
      <>
        <path d="M20 26.5 L27 23.5 M44 26.5 L37 23.5" stroke="#1E3A66" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="25" cy="31" rx="2.5" ry="3.2" fill="#1E3A66" />
        <ellipse cx="39" cy="31" rx="2.5" ry="3.2" fill="#1E3A66" />
        <path d="M24 44 q8 -7 16 0" fill="none" stroke="#1E3A66" strokeWidth="3" strokeLinecap="round" />
        <path d="M43.5 35 c1.8 3 2.6 4.4 2.6 5.5 a2.6 2.6 0 0 1 -5.2 0 c0 -1.1 0.8 -2.5 2.6 -5.5 Z" fill="#E6F4FF" opacity="0.95" />
      </>
    ),
  },
  {
    colors: ["#E3DBFF", "#A996F5", "#6E58D8"],
    face: (
      <>
        <path d="M20 24 q4 -3 8 -1 M44 24 q-4 -3 -8 -1" fill="none" stroke="#2C2266" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="25" cy="30" r="3.6" fill="#fff" />
        <circle cx="39" cy="30" r="3.6" fill="#fff" />
        <circle cx="25" cy="30.5" r="1.8" fill="#2C2266" />
        <circle cx="39" cy="30.5" r="1.8" fill="#2C2266" />
        <path d="M23 42 q2.5 -3 4.5 0 t4.5 0 t4.5 0 t4.5 0" fill="none" stroke="#2C2266" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M47 13 c2.2 3.6 3.2 5.3 3.2 6.6 a3.2 3.2 0 0 1 -6.4 0 c0 -1.3 1 -3 3.2 -6.6 Z" fill="#BFE6FF" />
      </>
    ),
  },
  {
    colors: ["#FFC2A8", "#FF6B4A", "#D6352A"],
    face: (
      <>
        <path d="M19 23 L28 27 M45 23 L36 27" stroke="#5C1408" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="25" cy="31" rx="2.5" ry="3" fill="#5C1408" />
        <ellipse cx="39" cy="31" rx="2.5" ry="3" fill="#5C1408" />
        <path d="M24 44 q8 -6 16 0" fill="none" stroke="#5C1408" strokeWidth="3.2" strokeLinecap="round" />
      </>
    ),
  },
];

export function GlassMood({ mood, size = 28, className, title }: { mood: number; size?: number; className?: string; title?: string }) {
  const uid = `gm-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const style = MOOD_STYLE[Math.max(0, Math.min(MOOD_STYLE.length - 1, mood))];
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
      <Defs uid={uid} />
      <Glossy uid={uid} name="s" d={PATHS.circle} colors={style.colors} shine={0.8}>
        {style.face}
      </Glossy>
    </svg>
  );
}
