import { useLayoutEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";

export type TabItem = { id: string; label: string; icon: LucideIcon; path: string };

/**
 * Posisi indikator terakhir disimpan di luar komponen. Setiap halaman memasang
 * ulang layout, jadi tanpa ini indikator akan "loncat". Dengan ini indikator
 * meluncur halus dari tab sebelumnya ke tab yang baru.
 */
let lastIndex: number | null = null;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Tab bar ala iOS 26: tekan lalu geser jari di sepanjang bar, gelembung kaca
 * mengikuti jari (sedikit membesar seperti lensa), lalu saat dilepas menempel
 * ke tab terdekat dan membuka halamannya. Ketuk biasa tetap berfungsi.
 */
const LiquidTabBar = ({ items }: { items: TabItem[] }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeIndex = items.findIndex((i) => i.path === location.pathname);

  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  // Pembiasan Liquid Glass (Chromium); browser lain tetap memakai kaca biasa
  const navGlass = useLiquidRefraction(navRef, { radius: 32, bezel: 24, scale: 56, blur: 7 });
  const lensGlass = useLiquidRefraction(lensRef, { radius: 22, bezel: 18, scale: 40, blur: 0.8 });
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const positions = useRef<number[]>([]);
  const pointer = useRef<{ id: number; startX: number; moved: boolean; downIndex: number } | null>(null);

  const [itemWidth, setItemWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  const x = useMotionValue(0);

  // Efek "jelly": lensa sedikit memanjang mengikuti kecepatan geser
  const vx = useVelocity(x);
  const stretch = useSpring(useTransform(vx, (v) => 1 + Math.min(Math.abs(v) / 4000, 0.18)), { stiffness: 500, damping: 30 });
  const squash = useTransform(stretch, (s) => 1 - (s - 1) * 0.5);

  const measure = () => {
    positions.current = itemRefs.current.map((el) => el?.offsetLeft ?? 0);
    setItemWidth(itemRefs.current[0]?.offsetWidth ?? 0);
  };

  useLayoutEffect(() => {
    measure();
    const target = activeIndex >= 0 ? activeIndex : 0;
    const from = lastIndex ?? target;
    x.set(positions.current[from] ?? 0);
    if (from !== target) animate(x, positions.current[target], ios.bouncy);
    if (activeIndex >= 0) lastIndex = activeIndex;

    const onResize = () => {
      measure();
      x.set(positions.current[activeIndex >= 0 ? activeIndex : 0] ?? 0);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const bounds = () => {
    const p = positions.current;
    return { min: p[0] ?? 0, max: p[p.length - 1] ?? 0 };
  };

  /** Ubah posisi jari menjadi posisi lensa, dengan efek karet di ujung */
  const fingerToX = (clientX: number) => {
    const nav = navRef.current;
    if (!nav) return 0;
    const raw = clientX - nav.getBoundingClientRect().left - itemWidth / 2;
    const { min, max } = bounds();
    if (raw < min) return min - (min - raw) * 0.25;
    if (raw > max) return max + (raw - max) * 0.25;
    return raw;
  };

  const nearestIndex = (pos: number) => {
    let best = 0;
    positions.current.forEach((p, i) => {
      if (Math.abs(p - pos) < Math.abs(positions.current[best] - pos)) best = i;
    });
    return best;
  };

  const updateHover = (pos: number) => {
    const idx = nearestIndex(pos);
    setHoverIndex((prev) => {
      if (prev !== idx) navigator.vibrate?.(6);
      return idx;
    });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    navRef.current?.setPointerCapture(e.pointerId);
    const target = clamp(fingerToX(e.clientX), bounds().min, bounds().max);
    pointer.current = { id: e.pointerId, startX: e.clientX, moved: false, downIndex: nearestIndex(target) };
    setDragging(true);
    updateHover(target);
    // Lensa langsung "melompat" ke bawah jari dengan pegas
    animate(x, target, ios.snappy);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.abs(e.clientX - p.startX) < 4) return;
    p.moved = true;
    const pos = fingerToX(e.clientX);
    x.stop();
    x.set(pos);
    updateHover(pos);
  };

  const release = (e: React.PointerEvent, cancelled = false) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setDragging(false);

    // Ketukan biasa: pakai tab di bawah jari; geser: pakai tab terdekat dari lensa
    const idx = cancelled ? Math.max(activeIndex, 0) : p.moved ? nearestIndex(x.get()) : p.downIndex;
    setHoverIndex(idx);
    animate(x, positions.current[idx], { ...ios.bouncy, velocity: vx.get() });

    if (!cancelled && idx !== activeIndex) {
      lastIndex = idx;
      navigate(items[idx].path);
    }
  };

  const shownIndex = dragging ? hoverIndex : activeIndex;
  const hasActive = activeIndex >= 0 || dragging;

  return (
    <nav
      ref={navRef}
      aria-label="Navigasi utama"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e)}
      onPointerCancel={(e) => release(e, true)}
      className="liquid-glass relative rounded-[32px] px-2 py-2 flex items-center gap-1 pointer-events-auto text-foreground touch-none select-none"
      style={navGlass}
    >
      {/* Indikator / lensa kaca yang mengikuti jari */}
      {itemWidth > 0 && (
        <motion.div
          aria-hidden
          className="absolute top-2 bottom-2 left-0 pointer-events-none"
          // Saat digeser, lensa naik di atas ikon sehingga ikon di bawahnya ikut terbiaskan (seperti iOS 26)
          style={{ x, width: itemWidth, scaleX: stretch, scaleY: squash, zIndex: dragging ? 20 : 0 }}
          initial={false}
          animate={{ opacity: hasActive ? 1 : 0 }}
          transition={ios.snappy}
        >
          <motion.div
            className="absolute inset-0 rounded-[22px]"
            animate={{ scale: dragging ? 1.18 : 1 }}
            transition={ios.bouncy}
          >
            {/* Warna aktif: memudar saat jari menggeser, berganti jadi kaca bening */}
            <motion.div
              className="absolute inset-0 rounded-[22px] bg-gradient-to-r from-[#076653] to-[#9DB51E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_6px_16px_-4px_rgba(7,102,83,0.5)]"
              animate={{ opacity: dragging ? 0 : 1 }}
              transition={ios.snappy}
            />
            <motion.div
              ref={lensRef}
              className={`liquid-glass absolute inset-0 rounded-[22px] [--lg-shadow:0_10px_28px_-6px_rgba(7,102,83,0.45),0_0_0_1px_rgba(7,102,83,0.12)] ${
                lensGlass.backdropFilter
                  ? "[--lg-bg:rgba(255,255,255,0.14)] [--lg-bg-2:rgba(255,255,255,0.04)]"
                  : "[--lg-bg:rgba(255,255,255,0.55)] [--lg-bg-2:rgba(255,255,255,0.2)] dark:[--lg-bg:rgba(255,255,255,0.2)] dark:[--lg-bg-2:rgba(255,255,255,0.06)]"
              }`}
              style={lensGlass}
              animate={{ opacity: dragging ? 1 : 0 }}
              transition={ios.snappy}
            />
          </motion.div>
        </motion.div>
      )}

      {items.map((item, i) => {
        const isShown = i === shownIndex;
        const onColor = isShown && !dragging;
        return (
          <button
            key={item.id}
            ref={(el) => (itemRefs.current[i] = el)}
            // Klik mouse/sentuh ditangani oleh gestur di <nav>; ini untuk keyboard (Enter/Spasi)
            onClick={(e) => {
              if (e.detail === 0 && i !== activeIndex) {
                lastIndex = i;
                navigate(item.path);
              }
            }}
            aria-current={i === activeIndex ? "page" : undefined}
            className={`relative z-10 flex flex-col items-center justify-center gap-1 w-[64px] sm:w-[80px] py-2 rounded-[22px] transition-colors duration-200 ${
              onColor
                ? "text-white"
                : isShown
                  ? "text-[#076653] dark:text-[#E3EF26]"
                  : "text-gray-500 dark:text-gray-400"
            }`}
          >
            <motion.span
              className="flex"
              animate={{ scale: dragging && isShown ? 1.2 : 1, y: dragging && isShown ? -1 : 0 }}
              transition={ios.bouncy}
            >
              <item.icon className="w-5 h-5" strokeWidth={isShown ? 2.5 : 2} />
            </motion.span>
            <span className="text-[8px] font-bold tracking-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default LiquidTabBar;
