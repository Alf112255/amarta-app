import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import { useLiquidDrop } from "@/lib/liquidDrop";

export type TabItem = { id: string; label: string; icon: LucideIcon; path: string };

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
  // Mengikuti desain Figma "Navbar / Liquid Glass": kaca bening (tanpa frost), pembiasan kuat di tepi
  const navGlass = useLiquidRefraction(navRef, { radius: 32, bezel: 16, scale: 36, blur: 2.2, lightIntensity: 0.6, rainbow: 0 });
  const lensGlass = useLiquidRefraction(lensRef, { radius: 22, bezel: 18, scale: 44, blur: 0.8, dispersion: 0.45, lightIntensity: 1, magnify: 0.14 });
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const positions = useRef<number[]>([]);
  const pointer = useRef<{ id: number; startX: number; moved: boolean; downIndex: number } | null>(null);

  const [itemWidth, setItemWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  // Lensa elastis seperti tetes air: molor saat meluncur, gepeng & memantul saat menempel.
  // Keadaannya disimpan di luar komponen (layout dipasang ulang tiap halaman) -> tetap mulus.
  const widthRef = useRef(0);
  const drop = useLiquidDrop("tabbar", () => widthRef.current);

  const measure = () => {
    positions.current = itemRefs.current.map((el) => el?.offsetLeft ?? 0);
    widthRef.current = itemRefs.current[0]?.offsetWidth ?? 0;
    setItemWidth(widthRef.current);
  };

  useLayoutEffect(() => {
    const first = positions.current.length === 0;
    measure();
    const target = positions.current[activeIndex >= 0 ? activeIndex : 0] ?? 0;
    if (first && !drop.ready) drop.jump(target);
    else if (first) drop.resume(target); // lanjutkan luncuran dari halaman sebelumnya
    else if (!pointer.current && Math.abs(drop.target - target) > 1) drop.glide(target);

    const onResize = () => {
      measure();
      drop.jump(positions.current[activeIndex >= 0 ? activeIndex : 0] ?? 0);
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
    // Lensa langsung mengalir ke bawah jari
    drop.setHold(true);
    drop.glide(target);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.abs(e.clientX - p.startX) < 4) return;
    p.moved = true;
    const pos = fingerToX(e.clientX);
    drop.glide(pos);
    updateHover(pos);
  };

  const release = (e: React.PointerEvent, cancelled = false) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setDragging(false);

    // Ketukan biasa: pakai tab di bawah jari; geser: pakai tab terdekat dari lensa
    const idx = cancelled ? Math.max(activeIndex, 0) : p.moved ? nearestIndex(drop.target) : p.downIndex;
    setHoverIndex(idx);
    drop.setHold(false);
    drop.glide(positions.current[idx]);

    if (!cancelled && idx !== activeIndex) {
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
      className="liquid-glass relative rounded-[32px] px-2 py-2 flex items-center gap-1 pointer-events-auto text-foreground touch-none select-none [--lg-bg:rgba(255,255,255,0.1)] [--lg-bg-2:rgba(255,255,255,0.06)] dark:[--lg-bg:rgba(20,22,24,0.18)] dark:[--lg-bg-2:rgba(20,22,24,0.12)] [--lg-shadow:0_10px_28px_-8px_rgba(15,41,33,0.2),inset_0_0_0_1px_rgba(255,255,255,0.7)] dark:[--lg-shadow:0_12px_30px_-8px_rgba(0,0,0,0.5),inset_0_0_0_1px_rgba(255,255,255,0.28)]"
      style={navGlass}
    >
      {/* Indikator / lensa kaca yang mengikuti jari */}
      {itemWidth > 0 && (
        <motion.div
          aria-hidden
          className="absolute top-2 bottom-2 left-0 pointer-events-none"
          // Saat digeser, lensa naik di atas ikon sehingga ikon di bawahnya ikut terbiaskan (seperti iOS 26)
          style={{ x: drop.pos, width: itemWidth, scaleX: drop.main, scaleY: drop.cross, originX: 0, zIndex: dragging ? 20 : 0 }}
          initial={false}
          animate={{ opacity: hasActive ? 1 : 0 }}
          transition={ios.snappy}
        >
          <motion.div
            className="absolute inset-0 rounded-[22px]"
            animate={{ scale: dragging ? 1.08 : 1 }}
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
                navigate(item.path);
              }
            }}
            aria-current={i === activeIndex ? "page" : undefined}
            className={`relative z-10 flex flex-col items-center justify-center gap-1 w-[64px] sm:w-[80px] py-2 rounded-[22px] transition-colors duration-200 ${
              onColor
                ? "text-white"
                : isShown
                  ? "text-[#076653] dark:text-[#E3EF26]"
                  : "text-gray-600 dark:text-gray-300"
            }`}
          >
            <motion.span
              className="flex"
              animate={{ scale: dragging && isShown ? 1.1 : 1, y: dragging && isShown ? -1 : 0 }}
              transition={ios.bouncy}
            >
              <item.icon className="w-5 h-5 glass-halo-icon" strokeWidth={isShown ? 2.5 : 2} />
            </motion.span>
            <span className={`text-[10px] font-semibold tracking-tight ${onColor ? "" : "glass-halo"}`}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default LiquidTabBar;
