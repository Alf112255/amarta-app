import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";

const TRACK_W = 52;
const TRACK_H = 32;
const KNOB = 26;
const PAD = 3;
const X_OFF = PAD;
const X_ON = TRACK_W - KNOB - PAD;

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
};

/**
 * Toggle bergaya iOS 26: saat ditekan, kenop membesar menjadi tetes kaca bening yang membiaskan
 * warna jalur di bawahnya (pembiasan aktif di browser Chromium), memanjang saat bergerak,
 * lalu menempel kembali dengan pegas. Bisa diketuk atau digeser, dan dioperasikan dengan keyboard.
 */
const LiquidSwitch = ({ checked, onChange, label }: Props) => {
  const [pressed, setPressed] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; startX: number; moved: boolean } | null>(null);
  const glass = useLiquidRefraction(knobRef, { radius: KNOB / 2, bezel: 9, scale: 24, blur: 0.4, dispersion: 0.5, lightIntensity: 1, magnify: 0.18 });

  const toggle = (next: boolean) => {
    if (next !== checked) {
      navigator.vibrate?.(8);
      onChange(next);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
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
    setDragX(Math.min(X_ON + 4, Math.max(X_OFF - 4, base + dx)));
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

  const x = dragX ?? (checked ? X_ON : X_OFF);
  const glassy = pressed;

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
      className="relative shrink-0 rounded-full touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-[#076653]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
      style={{ width: TRACK_W, height: TRACK_H }}
    >
      {/* Jalur */}
      <span
        className={`absolute inset-0 rounded-full transition-colors duration-300 ${
          checked ? "bg-gradient-to-r from-[#076653] to-[#4E9A3A]" : "bg-foreground/15"
        } shadow-[inset_0_1px_2px_rgba(0,0,0,0.15)]`}
      />
      {/* Kenop: putih saat diam, menjadi tetes kaca saat ditekan */}
      <motion.span
        ref={knobRef}
        className={`absolute rounded-full ${glassy ? "liquid-glass" : "bg-white"} ${
          glassy && glass.backdropFilter ? "[--lg-bg:rgba(255,255,255,0.12)] [--lg-bg-2:rgba(255,255,255,0.03)]" : ""
        } ${glassy && !glass.backdropFilter ? "[--lg-bg:rgba(255,255,255,0.55)] [--lg-bg-2:rgba(255,255,255,0.3)]" : ""}`}
        style={{
          top: PAD,
          left: 0,
          width: KNOB,
          height: KNOB,
          boxShadow: glassy ? undefined : "0 3px 8px rgba(0,0,0,0.18), 0 1px 1px rgba(0,0,0,0.08)",
          ...(glassy ? glass : {}),
        }}
        initial={false}
        animate={{
          x,
          scaleX: glassy ? (dragX !== null ? 1.6 : 1.45) : 1,
          scaleY: glassy ? 1.3 : 1,
        }}
        transition={dragX !== null ? { type: "spring", stiffness: 900, damping: 45 } : ios.bouncy}
      />
    </button>
  );
};

export default LiquidSwitch;
