import { useId } from "react";
import { Frosted } from "@/components/GlassIcon";
import { LOGO_LEAVES, LOGO_VEINS } from "@/components/amartaLogoPaths";

/**
 * Logo AMARTA bergaya kaca buram transparan: bentuk sama persis dengan logo asli (dilacak dari
 * gambar aslinya), hanya gayanya yang diganti — daun kaca hijau setengah bening dengan tepi
 * bercahaya, urat daun putih, di atas cahaya gradien lembut.
 */
const LEAVES = LOGO_LEAVES.map((d) => ({ d }));

type Props = {
  size?: number;
  className?: string;
  /** cahaya gradien lembut di belakang daun */
  light?: boolean;
  title?: string;
};

export default function AmartaLogo({ size = 48, className, light = true, title = "AMARTA" }: Props) {
  const uid = `al-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label={title} style={{ overflow: "visible" }}>
      <title>{title}</title>
      {light && (
        <>
          <defs>
            <radialGradient id={`${uid}-light`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#EAFBB4" stopOpacity="0.9" />
              <stop offset="0.45" stopColor="#9BE8C0" stopOpacity="0.45" />
              <stop offset="1" stopColor="#9BE8C0" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-light2`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#62D6C6" stopOpacity="0.4" />
              <stop offset="1" stopColor="#62D6C6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="29" cy="26" r="30" fill={`url(#${uid}-light)`} />
          <circle cx="40" cy="40" r="20" fill={`url(#${uid}-light2)`} />
        </>
      )}
      <Frosted
        uid={uid}
        glow={["#B8EE6A", "#0F8A4F"]}
        tint={0.95}
        fadeY={[5, 59]}
        front={LEAVES}
        glyph={
          <g fill="#fff" fillOpacity="0.85">
            {LOGO_VEINS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        }
      />
    </svg>
  );
}
