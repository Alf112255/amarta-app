import nightSky from "@/assets/exercise/night-sky.jpg";
import bodyOutline from "@/assets/exercise/body-outline.png";
import bodySilhouette from "@/assets/exercise/body-silhouette.png";
import type { Exercise } from "@/lib/exercises";

/** Bagian gambar langit malam yang diperbesar untuk tiap latihan, agar setiap cover berbeda */
const CROP: Record<string, { origin: string; scale: number }> = {
  box: { origin: "60% 40%", scale: 1.5 }, // pusaran angin
  "478": { origin: "22% 10%", scale: 1.35 }, // bulan & bintang
  grounding: { origin: "50% 66%", scale: 1.45 }, // awan yang bercahaya
  bodyscan: { origin: "50% 96%", scale: 1 }, // bukit di bawah
};

/** Cover latihan: ilustrasi langit malam + (untuk Body Scan) siluet tubuh */
const ExerciseCover = ({ exercise, className = "" }: { exercise: Exercise; className?: string }) => (
  <div className={`relative w-full h-full overflow-hidden bg-[#2B1A5C] ${className}`} role="img" aria-label={`Ilustrasi ${exercise.title}`}>
    <img
      src={nightSky}
      alt=""
      loading="lazy"
      decoding="async"
      className="absolute inset-0 w-full h-full object-cover"
      style={{
        objectPosition: CROP[exercise.id]?.origin ?? "50% 50%",
        transform: `scale(${CROP[exercise.id]?.scale ?? 1})`,
        transformOrigin: CROP[exercise.id]?.origin ?? "50% 50%",
      }}
    />
    {exercise.id === "box" && <BoxGlass />}
    {exercise.id === "grounding" && <GroundingGlass />}
    {exercise.id === "bodyscan" && (
      <div className="absolute left-1/2 -translate-x-1/2 bottom-[5%] h-[88%]">
        <BodyFigure className="h-full" />
      </div>
    )}
  </div>
);

/** Gaya kaca buram (frosted glass): blur latar + lapisan putih tipis + tepi & kilau terang */
const frost: React.CSSProperties = {
  background: "linear-gradient(145deg, rgba(255,255,255,0.28), rgba(255,255,255,0.08))",
  WebkitBackdropFilter: "blur(10px) saturate(160%)",
  backdropFilter: "blur(10px) saturate(160%)",
  border: "1px solid rgba(255,255,255,0.45)",
  boxShadow: "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -8px 16px rgba(255,255,255,0.06), 0 10px 30px -10px rgba(20,8,50,0.55)",
};

/** Pernapasan Kotak: panel kaca kotak, lingkaran napas, titik cahaya yang menyusuri tepi */
const BoxGlass = () => (
  <div className="absolute inset-0 flex items-center justify-center">
    <div className="relative h-[64%] aspect-square rounded-[24%]" style={frost}>
      <div className="absolute inset-[30%] rounded-full" style={{ ...frost, background: "linear-gradient(145deg, rgba(255,255,255,0.35), rgba(255,255,255,0.1))" }} />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <radialGradient id="box-dot-glow">
            <stop offset="0%" stopColor="#E3EF26" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#E3EF26" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* titik cahaya: satu putaran = 16 detik (4 sisi x 4 detik) */}
        <circle r="11" fill="url(#box-dot-glow)">
          <animateMotion dur="16s" repeatCount="indefinite" path="M24 0 H76 Q100 0 100 24 V76 Q100 100 76 100 H24 Q0 100 0 76 V24 Q0 0 24 0 Z" />
        </circle>
        <circle r="4.2" fill="#E3EF26">
          <animateMotion dur="16s" repeatCount="indefinite" path="M24 0 H76 Q100 0 100 24 V76 Q100 100 76 100 H24 Q0 100 0 76 V24 Q0 0 24 0 Z" />
        </circle>
      </svg>
    </div>
  </div>
);

/** Grounding: lima bulatan kaca bertingkat 5 -> 1 */
const GroundingGlass = () => {
  const orbs = [
    { n: 5, x: 13, y: 70, d: 23 },
    { n: 4, x: 32, y: 56, d: 20 },
    { n: 3, x: 50, y: 44, d: 17.5 },
    { n: 2, x: 67, y: 34, d: 15 },
    { n: 1, x: 83, y: 26, d: 12.5 },
  ];
  return (
    <div className="absolute inset-0" style={{ containerType: "size" }}>
      {orbs.map((o) => (
        <div
          key={o.n}
          className="absolute rounded-full flex items-center justify-center text-white font-extrabold"
          style={{
            ...frost,
            left: `${o.x}%`,
            top: `${o.y}%`,
            width: `${o.d}cqw`,
            height: `${o.d}cqw`,
            transform: "translate(-50%, -50%)",
            fontSize: `${o.d * 0.42}cqw`,
            textShadow: "0 1px 6px rgba(30,10,70,0.5)",
          }}
        >
          {o.n}
        </div>
      ))}
    </div>
  );
};

/**
 * Siluet tubuh dari ilustrasi pengguna. `region` (0 = ujung kepala, 1 = telapak kaki)
 * disorot dengan cahaya; tanpa region, seluruh tubuh tampil lembut.
 */
export const BodyFigure = ({ region, className = "", accent = "#E3EF26" }: { region?: [number, number]; className?: string; accent?: string }) => {
  const mask = {
    WebkitMaskImage: `url(${bodySilhouette})`,
    maskImage: `url(${bodySilhouette})`,
    WebkitMaskSize: "100% 100%",
    maskSize: "100% 100%",
  } as const;
  return (
    <div className={`relative aspect-[717/1397] ${className}`}>
      {/* isian tubuh yang lembut */}
      <div className="absolute inset-0 bg-white/15" style={mask} />
      {/* bagian yang disorot */}
      {region && (
        <div className="absolute inset-0" style={mask}>
          <div
            className="absolute inset-x-0 transition-[top,height] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{
              top: `${region[0] * 100}%`,
              height: `${(region[1] - region[0]) * 100}%`,
              background: `linear-gradient(180deg, transparent, ${accent} 30%, ${accent} 70%, transparent)`,
              opacity: 0.85,
            }}
          />
        </div>
      )}
      <img src={bodyOutline} alt="" className="absolute inset-0 w-full h-full" draggable={false} />
    </div>
  );
};

export default ExerciseCover;
