import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
  type PanInfo,
} from "framer-motion";
import { HeartPulse } from "lucide-react";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import { DESKTOP_SIDEBAR_SPACE, isDesktop } from "@/lib/layout";

export const HEART_SIZE = 60;
const MARGIN = 16;
const TOP_SAFE = 24;
/** Ruang di bawah yang dipakai bar navigasi, supaya tombol tidak menutupinya */
const BOTTOM_NAV_SPACE = 112;
const STORAGE_KEY = "amarta_heart_position";
/** Jarak posisi awal dari batas bawah, agar tidak menutupi tombol kirim/konfirmasi */
const DEFAULT_LIFT = 96;

export type HeartSide = "left" | "right";
export type HeartPosition = { x: number; y: number; side: HeartSide };

type Stored = { side: HeartSide; yRatio: number };

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

const getBounds = () => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return {
    // Desktop: jangan menabrak sidebar kiri, dan tidak ada tab bar di bawah
    left: isDesktop() ? DESKTOP_SIDEBAR_SPACE : MARGIN,
    right: vw - HEART_SIZE - MARGIN,
    top: TOP_SAFE,
    bottom: Math.max(TOP_SAFE, vh - HEART_SIZE - (isDesktop() ? MARGIN * 2 : BOTTOM_NAV_SPACE)),
  };
};

const readStored = (): Stored => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if ((parsed.side === "left" || parsed.side === "right") && typeof parsed.yRatio === "number") {
        return parsed;
      }
    }
  } catch {
    /* abaikan data rusak */
  }
  // Posisi awal: kanan bawah, sedikit di atas bar navigasi & kolom input (chat/booking)
  const b = getBounds();
  const range = b.bottom - b.top || 1;
  return { side: "right", yRatio: Math.max(0, (b.bottom - DEFAULT_LIFT - b.top) / range) };
};

/** Ubah posisi tersimpan (relatif) menjadi koordinat piksel untuk layar saat ini */
const resolvePosition = (s: Stored): HeartPosition => {
  const b = getBounds();
  return {
    side: s.side,
    x: s.side === "left" ? b.left : b.right,
    y: b.top + (b.bottom - b.top) * clamp(s.yRatio, 0, 1),
  };
};

type Props = {
  hidden: boolean;
  onTap: () => void;
  onPositionChange?: (pos: HeartPosition) => void;
};

/**
 * Tombol hati mengambang yang bisa digeser ke mana saja (seperti AssistiveTouch iOS).
 * Saat dilepas, tombol "dilempar" dan menempel ke tepi kiri/kanan terdekat dengan
 * animasi pegas, lalu posisinya disimpan agar tetap sama setelah pindah halaman.
 */
const FloatingHeartButton = ({ hidden, onTap, onPositionChange }: Props) => {
  const initial = useRef(resolvePosition(readStored())).current;
  const x = useMotionValue(initial.x);
  const y = useMotionValue(initial.y);
  const [bounds, setBounds] = useState(getBounds);
  const [isDragging, setIsDragging] = useState(false);
  const draggedRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const glass = useLiquidRefraction(buttonRef, { radius: 22, bezel: 14, scale: 40, blur: 0.8, dispersion: 0.35, lightIntensity: 1, magnify: 0.08 });

  // Efek "jelly": tombol sedikit memanjang searah gerakan, seperti tetesan cairan
  const vx = useVelocity(x);
  const vy = useVelocity(y);
  const rawScaleX = useTransform([vx, vy], ([a, b]: number[]) =>
    1 + clamp((Math.abs(a) - Math.abs(b)) / 12000, -0.05, 0.05),
  );
  const rawScaleY = useTransform([vx, vy], ([a, b]: number[]) =>
    1 + clamp((Math.abs(b) - Math.abs(a)) / 12000, -0.05, 0.05),
  );
  const scaleX = useSpring(rawScaleX, { stiffness: 500, damping: 40 });
  const scaleY = useSpring(rawScaleY, { stiffness: 500, damping: 40 });

  const report = useCallback(
    (side: HeartSide, nx: number, ny: number) => onPositionChange?.({ side, x: nx, y: ny }),
    [onPositionChange],
  );

  const persist = (side: HeartSide, ny: number) => {
    const b = getBounds();
    const range = b.bottom - b.top || 1;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ side, yRatio: clamp((ny - b.top) / range, 0, 1) }));
  };

  useEffect(() => {
    report(initial.side, initial.x, initial.y);

    // Saat ukuran layar berubah (rotasi / resize), pindahkan tombol dengan halus
    const onResize = () => {
      setBounds(getBounds());
      const pos = resolvePosition(readStored());
      animate(x, pos.x, ios.smooth);
      animate(y, pos.y, ios.smooth);
      report(pos.side, pos.x, pos.y);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    setIsDragging(false);
    const b = getBounds();
    const vw = window.innerWidth;

    // Proyeksikan posisi berdasarkan kecepatan lemparan (seperti momentum iOS)
    const projectedX = x.get() + info.velocity.x * 0.18;
    const projectedY = y.get() + info.velocity.y * 0.18;

    const side: HeartSide = projectedX + HEART_SIZE / 2 < vw / 2 ? "left" : "right";
    const targetX = side === "left" ? b.left : b.right;
    const targetY = clamp(projectedY, b.top, b.bottom);

    animate(x, targetX, { ...ios.bouncy, velocity: info.velocity.x });
    animate(y, targetY, { ...ios.bouncy, velocity: info.velocity.y });

    persist(side, targetY);
    report(side, targetX, targetY);
  };

  return (
    <motion.div
      className="fixed top-0 left-0 z-[9998] touch-none select-none"
      style={{ x, y, width: HEART_SIZE, height: HEART_SIZE, pointerEvents: hidden ? "none" : "auto" }}
      drag
      dragMomentum={false}
      dragElastic={0.22}
      dragConstraints={bounds}
      onPointerDown={() => {
        draggedRef.current = false;
      }}
      onDragStart={() => {
        draggedRef.current = true;
        setIsDragging(true);
      }}
      onDragEnd={handleDragEnd}
      whileTap={{ scale: 0.9 }}
      whileDrag={{ scale: 1.12 }}
      transition={ios.bouncy}
    >
      <motion.button
        ref={buttonRef}
        type="button"
        aria-label="Buka konsultasi (tahan & geser untuk memindahkan)"
        onClick={() => {
          if (!draggedRef.current) onTap();
        }}
        initial={false}
        animate={hidden ? { scale: 0.3, opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={ios.bouncy}
        style={{ scaleX, scaleY, ...glass }}
        className={`liquid-glass-tint liquid-shimmer w-full h-full rounded-[22px] flex items-center justify-center text-white ${
          glass.backdropFilter ? "[--lg-bg:rgba(7,102,83,0.55)] [--lg-bg-2:rgba(150,190,40,0.35)]" : ""
        } ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <motion.span
          animate={isDragging ? { scale: 1 } : { scale: [1, 1.12, 1, 1.08, 1] }}
          transition={isDragging ? ios.snappy : { duration: 1.6, repeat: Infinity, ease: "easeInOut", times: [0, 0.15, 0.3, 0.45, 0.7] }}
          className="relative z-10 flex"
        >
          <HeartPulse className="w-7 h-7 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]" strokeWidth={2.2} />
        </motion.span>
      </motion.button>
    </motion.div>
  );
};

export default FloatingHeartButton;
