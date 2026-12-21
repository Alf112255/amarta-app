import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";

export type TabItem = { id: string; label: string; icon: LucideIcon; path: string };

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Gerak lensa dijalankan dengan Web Animations API: dikerjakan GPU/compositor, sehingga tetap
 * mulus walau thread utama sedang sibuk memuat halaman baru setelah tab diketuk.
 * Keadaan disimpan di luar komponen karena tab bar dipasang ulang di setiap halaman: animasi
 * yang sedang berjalan dilanjutkan oleh tab bar di halaman berikutnya tanpa terputus.
 */
const GLIDE_MS = 420;
const GLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const glide = { from: 0, to: 0, start: 0, known: false };

/** Waktu di timeline animasi dokumen (sama untuk lensa lama & lensa di halaman baru). */
const now = () => {
  const t = document.timeline?.currentTime;
  return typeof t === "number" ? t : performance.now();
};

function currentX(el: HTMLElement): number {
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return glide.to;
  return new DOMMatrixReadOnly(t).m41;
}

/** Jalankan (atau lanjutkan) luncuran lensa dari glide.from ke glide.to. */
function runGlide(el: HTMLElement) {
  el.getAnimations().forEach((a) => a.cancel());
  el.style.transform = `translate3d(${glide.to}px,0,0)`;
  const dist = glide.to - glide.from;
  const elapsed = now() - glide.start;
  if (Math.abs(dist) < 1 || elapsed >= GLIDE_MS) return;
  // sedikit memanjang di tengah luncuran, lalu kembali normal (tanpa memantul)
  const stretch = 1 + Math.min(0.16, Math.abs(dist) / 700);
  const anim = el.animate(
    [
      { transform: `translate3d(${glide.from}px,0,0) scaleX(1)` },
      { transform: `translate3d(${glide.from + dist * 0.55}px,0,0) scaleX(${stretch})`, offset: 0.45 },
      { transform: `translate3d(${glide.to}px,0,0) scaleX(1)` },
    ],
    { duration: GLIDE_MS, easing: GLIDE_EASE },
  );
  // semua lensa memakai titik mulai yang sama -> lensa di halaman baru melanjutkan tepat dari posisi lensa lama
  anim.startTime = glide.start;
}

function glideTo(el: HTMLElement, to: number) {
  glide.from = glide.known ? currentX(el) : to;
  glide.to = to;
  glide.start = now();
  glide.known = true;
  runGlide(el);
}

/**
 * Tab bar ala iOS 26: tekan lalu geser jari di sepanjang bar, gelembung kaca mengikuti jari
 * (dengan pantulan cahaya), lalu saat dilepas menempel ke tab terdekat dan membuka halamannya.
 */
const LiquidTabBar = ({ items }: { items: TabItem[] }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeIndex = items.findIndex((i) => i.path === location.pathname);

  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const lensGlassRef = useRef<HTMLDivElement>(null);
  // Pembiasan Liquid Glass (Chromium); browser lain tetap memakai kaca biasa
  // kaca benar-benar bening: tanpa blur, bentuknya dari tepi tebal yang membiaskan & bercahaya
  // distorsi tepi sedang + cahaya yang membias di tepi (kilau terang & semburat warna tipis)
  const navGlass = useLiquidRefraction(navRef, { radius: 34, bezel: 20, scale: 40, blur: 0, lightIntensity: 1.25, dispersion: 0.2, magnify: 0.03, rainbow: 0 });
  const lensGlass = useLiquidRefraction(lensGlassRef, { radius: 26, bezel: 8, scale: 8, blur: 0, dispersion: 0.18, lightIntensity: 1, magnify: 0.07, rainbow: 0 });
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const positions = useRef<number[]>([]);
  const pointer = useRef<{ id: number; startX: number; moved: boolean; downIndex: number; x: number } | null>(null);
  const frame = useRef(0);

  const [itemWidth, setItemWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  const measure = () => {
    positions.current = itemRefs.current.map((el) => el?.offsetLeft ?? 0);
    setItemWidth(itemRefs.current[0]?.offsetWidth ?? 0);
  };

  useLayoutEffect(() => {
    measure();
    const el = lensRef.current;
    const target = positions.current[activeIndex >= 0 ? activeIndex : 0] ?? 0;
    if (el && !pointer.current) {
      if (!glide.known) {
        glide.from = glide.to = target;
        glide.known = true;
        el.style.transform = `translate3d(${target}px,0,0)`;
      } else if (Math.abs(glide.to - target) > 1) {
        // pindah halaman lewat cara lain (tautan, tombol kembali): meluncur dari posisi terakhir
        glide.from = glide.to;
        glide.to = target;
        glide.start = now();
        runGlide(el);
      } else {
        runGlide(el); // lanjutkan luncuran yang dimulai di halaman sebelumnya
      }
    }
    const onResize = () => {
      measure();
      const x = positions.current[activeIndex >= 0 ? activeIndex : 0] ?? 0;
      glide.from = glide.to = x;
      if (lensRef.current) runGlide(lensRef.current);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeIndex, itemWidth]);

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
    const downIndex = nearestIndex(target);
    pointer.current = { id: e.pointerId, startX: e.clientX, moved: false, downIndex, x: target };
    setDragging(true);
    updateHover(target);
    // lensa langsung meluncur ke tab di bawah jari
    if (lensRef.current) glideTo(lensRef.current, positions.current[downIndex]);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.abs(e.clientX - p.startX) < 4) return;
    p.moved = true;
    p.x = fingerToX(e.clientX);
    updateHover(p.x);
    // ikuti jari, paling banyak sekali per frame
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        const el = lensRef.current;
        const cur = pointer.current;
        if (!el || !cur) return;
        el.getAnimations().forEach((a) => a.cancel());
        el.style.transform = `translate3d(${cur.x}px,0,0)`;
        glide.from = glide.to = cur.x;
      });
    }
  };

  const release = (e: React.PointerEvent, cancelled = false) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setDragging(false);

    // Ketukan biasa: pakai tab di bawah jari; geser: pakai tab terdekat dari lensa
    const idx = cancelled ? Math.max(activeIndex, 0) : p.moved ? nearestIndex(p.x) : p.downIndex;
    setHoverIndex(idx);
    if (lensRef.current) glideTo(lensRef.current, positions.current[idx]);

    // Pindah halaman setelah lensa sempat bergerak 2 frame di GPU, agar render halaman baru (berat)
    // tidak menunda mulainya animasi
    if (!cancelled && idx !== activeIndex) {
      const path = items[idx].path;
      requestAnimationFrame(() => requestAnimationFrame(() => navigate(path)));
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
      // Kaca bening ala iOS: latar tampak lembut di dalamnya, tepi tebal bercahaya & membiaskan
      className="liquid-glass tabbar-glass relative rounded-[34px] px-2 py-2 flex items-center gap-1 pointer-events-auto text-foreground touch-none select-none"
      style={navGlass}
    >
      {/* Lensa: posisinya diatur lewat transform (GPU), bukan render React */}
      <div
        ref={lensRef}
        aria-hidden
        className="absolute top-2 bottom-2 left-0 pointer-events-none will-change-transform"
        style={{ width: itemWidth || 64, opacity: hasActive && itemWidth ? 1 : 0, zIndex: 0, transition: "opacity 0.2s" }}
      >
        {/* saat digeser: gelembung kaca membesar melewati tinggi bar, seperti lensa pembesar iOS */}
        <motion.div className="absolute inset-0" animate={{ scaleX: dragging ? 1.22 : 1, scaleY: dragging ? 1.32 : 1 }} transition={ios.snappy}>
          {/* tab aktif: pil kaca gelap transparan */}
          <motion.div
            className="tabbar-active absolute inset-0 rounded-[26px]"
            animate={{ opacity: dragging ? 0 : 1 }}
            transition={{ duration: 0.16 }}
          />
          {/* gelembung bening yang memperbesar & membiaskan cahaya (semburat jingga-biru di tepinya) */}
          <motion.div
            ref={lensGlassRef}
            className={`tabbar-bubble absolute inset-0 rounded-[26px] ${lensGlass.backdropFilter ? "" : "tabbar-bubble-fallback"}`}
            style={lensGlass}
            animate={{ opacity: dragging ? 1 : 0 }}
            transition={{ duration: 0.16 }}
          />
        </motion.div>
      </div>

      {items.map((item, i) => {
        const isShown = i === shownIndex;
        const onActive = isShown && !dragging;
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
            className={`relative z-10 flex flex-col items-center justify-center gap-1 w-[64px] sm:w-[80px] py-2 rounded-[26px] transition-[color,transform] duration-200 ${
              onActive ? "text-white" : isShown ? "text-primary" : "text-foreground/80"
            }`}
            // di bawah gelembung saat digeser: ikon tampil tajam di atas kaca & sedikit membesar (bukan salinan terbiaskan)
            style={{ transform: isShown && dragging ? "scale(1.14)" : undefined }}
          >
            <item.icon className={`w-[22px] h-[22px] ${isShown ? "" : "glass-halo-icon"}`} strokeWidth={isShown ? 2.4 : 2} />
            <span className={`text-[11px] font-semibold tracking-tight leading-none ${isShown ? "" : "glass-halo"}`}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default LiquidTabBar;
