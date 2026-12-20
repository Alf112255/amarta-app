import { useRef, useState } from "react";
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

const X_OFF = PAD;
const X_ON = W - KNOB - PAD;

export default function ThemeToggle({ checked, onChange, label = "Mode gelap" }: { checked: boolean; onChange: (next: boolean) => void; label?: string }) {
  const [pressed, setPressed] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef<{ id: number; startX: number; moved: boolean } | null>(null);

  const toggle = (next: boolean) => {
    if (next !== checked) {
      navigator.vibrate?.(8);
      onChange(next);
    }
  };

  // Tekan: kenop membesar; geser: kenop mengikuti jari; lepas: menempel ke sisi terdekat
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, moved: false };
    setPressed(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    const base = checked ? X_ON : X_OFF;
    setDragX(Math.min(X_ON + 3, Math.max(X_OFF - 3, base + dx)));
  };
  const end = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setPressed(false);
    if (!cancelled) {
      if (d.moved && dragX !== null) toggle(dragX > (X_OFF + X_ON) / 2);
      else toggle(!checked);
    }
    setDragX(null);
  };

  // tampilan mengikuti posisi kenop saat digeser (melewati tengah = sisi seberang)
  const x = dragX ?? (checked ? X_ON : X_OFF);
  const dark = dragX !== null ? dragX > (X_OFF + X_ON) / 2 : checked;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          toggle(!checked);
        }
      }}
      className={`theme-toggle ${dark ? "is-dark" : "is-light"} relative shrink-0 rounded-full outline-none touch-none select-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/60`}
      style={{ width: W, height: H }}
    >
      {/* ikon redup di jalur (sisi yang tidak ditutupi kenop) */}
      <Sun className="theme-toggle-sun absolute left-[8px] top-1/2 -translate-y-1/2 w-[18px] h-[18px] transition-opacity duration-300" color="#FFC93C" />
      <Moon className="theme-toggle-moon absolute right-[9px] top-1/2 -translate-y-1/2 w-[17px] h-[17px] transition-opacity duration-300" color="#9DB8FF" />
      <motion.span
        className="theme-toggle-knob absolute top-1/2 rounded-full flex items-center justify-center"
        style={{ width: KNOB, height: KNOB, marginTop: -KNOB / 2, left: 0 }}
        initial={false}
        animate={{ x, scaleX: pressed && dragX !== null ? 1.3 : pressed ? 1.18 : 1, scaleY: pressed && dragX !== null ? 1.1 : pressed ? 1.18 : 1 }}
        transition={dragX !== null ? { type: "spring", stiffness: 900, damping: 45 } : ios.snappy}
      >
        {dark ? <Moon className="w-[17px] h-[17px]" color="#FFFFFF" /> : <Sun className="w-[18px] h-[18px]" color="#FFFFFF" />}
      </motion.span>
    </button>
  );
}
