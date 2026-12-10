import { useId } from "react";
import { Frosted } from "@/components/GlassIcon";

/**
 * Logo AMARTA bergaya kaca buram transparan: lima daun (bentuk logo asli) dari kaca hijau
 * setengah bening dengan tepi bercahaya, di atas cahaya gradien lembut.
 */
const LEAVES = [
  // daun tengah
  { d: "M32 8.5 C39.5 16 41 27.5 32 41 C23 27.5 24.5 16 32 8.5 Z" },
  // tunas kiri & kanan
  { d: "M21.6 15.5 C25.6 18.4 27.2 25 24.2 30.6 C19.3 28 18.4 20.6 21.6 15.5 Z" },
  { d: "M42.4 15.5 C38.4 18.4 36.8 25 39.8 30.6 C44.7 28 45.6 20.6 42.4 15.5 Z" },
  // daun bawah kiri & kanan
  { d: "M8.5 32.5 C19 31 28.5 36.5 30.8 47 C20.6 48.2 10.8 43.2 8.5 32.5 Z" },
  { d: "M55.5 32.5 C45 31 35.5 36.5 33.2 47 C43.4 48.2 53.2 43.2 55.5 32.5 Z" },
];

const VEINS = ["M32 17 V34", "M14.5 36.5 L26 44", "M49.5 36.5 L38 44"];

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
        tint={0.68}
        front={LEAVES}
        glyph={
          <g stroke="#fff" strokeOpacity="0.75" strokeWidth="1.3" strokeLinecap="round" fill="none">
            {VEINS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        }
      />
    </svg>
  );
}
