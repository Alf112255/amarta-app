import nightSky from "@/assets/exercise/night-sky.jpg";
import bodyOutline from "@/assets/exercise/body-outline.png";
import bodySilhouette from "@/assets/exercise/body-silhouette.png";
import type { Exercise } from "@/lib/exercises";

/** Bagian gambar langit malam yang diperbesar untuk tiap latihan, agar setiap cover berbeda */
const CROP: Record<string, { origin: string; scale: number }> = {
  box: { origin: "78% 34%", scale: 1.9 }, // pusaran angin
  "478": { origin: "22% 10%", scale: 1.35 }, // bulan & bintang
  grounding: { origin: "50% 70%", scale: 1.8 }, // awan yang bercahaya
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
    {exercise.id === "bodyscan" && (
      <div className="absolute left-1/2 -translate-x-1/2 bottom-[5%] h-[88%]">
        <BodyFigure className="h-full" />
      </div>
    )}
  </div>
);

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
