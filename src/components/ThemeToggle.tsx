import { motion } from "framer-motion";
import { ios } from "@/lib/motion";

/**
 * Tombol mode terang/gelap (sesuai referensi pengguna): jalur gelap yang cekung dengan tepi
 * bercahaya — kuning di sisi matahari, biru di sisi bulan — dan kenop bulat berisi ikon.
 * Mode gelap: kenop biru tua dengan bulan & bintang di kanan, matahari redup di kiri.
 * Mode terang: kenop kuning dengan matahari di kiri, bulan redup di kanan.
 */
const W = 66;
const H = 36;
const KNOB = 28;
const PAD = 4;

const Sun = ({ className, color }: { className?: string; color: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <circle cx="12" cy="12" r="4.6" fill={color} />
    {Array.from({ length: 8 }).map((_, i) => {
      const a = (i * Math.PI) / 4;
      return (
        <line
          key={i}
          x1={12 + Math.cos(a) * 7.4}
          y1={12 + Math.sin(a) * 7.4}
          x2={12 + Math.cos(a) * 10}
          y2={12 + Math.sin(a) * 10}
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );
    })}
  </svg>
);

const Moon = ({ className, color }: { className?: string; color: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M15.6 18.6A7.6 7.6 0 0 1 9.3 4.4a7.6 7.6 0 1 0 10.2 10.9 7.6 7.6 0 0 1-3.9 3.3Z" fill={color} />
    <path d="M17.2 4.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5Z M20.2 8.6l.35.9.9.35-.9.35-.35.9-.35-.9-.9-.35.9-.35Z" fill={color} />
  </svg>
);

export default function ThemeToggle({ checked, onChange, label = "Mode gelap" }: { checked: boolean; onChange: (next: boolean) => void; label?: string }) {
  const dark = checked;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        navigator.vibrate?.(8);
        onChange(!dark);
      }}
      className={`theme-toggle ${dark ? "is-dark" : "is-light"} relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/60`}
      style={{ width: W, height: H }}
    >
      {/* ikon redup di jalur (sisi yang tidak ditutupi kenop) */}
      <Sun className="theme-toggle-sun absolute left-[8px] top-1/2 -translate-y-1/2 w-[18px] h-[18px] transition-opacity duration-300" color="#FFC93C" />
      <Moon className="theme-toggle-moon absolute right-[9px] top-1/2 -translate-y-1/2 w-[17px] h-[17px] transition-opacity duration-300" color="#9DB8FF" />
      <motion.span
        className="theme-toggle-knob absolute top-1/2 rounded-full flex items-center justify-center"
        style={{ width: KNOB, height: KNOB, marginTop: -KNOB / 2, left: 0 }}
        initial={false}
        animate={{ x: dark ? W - KNOB - PAD : PAD }}
        transition={ios.snappy}
      >
        {dark ? <Moon className="w-[17px] h-[17px]" color="#FFFFFF" /> : <Sun className="w-[18px] h-[18px]" color="#FFFFFF" />}
      </motion.span>
    </button>
  );
}
