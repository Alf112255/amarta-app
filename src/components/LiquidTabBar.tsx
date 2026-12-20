import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import { LightSheen, ScrollSheen, SHEEN_FROM, SHEEN_TO, sheenTransform } from "@/components/LightSheen";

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

/** Kilau cahaya menyapu lensa searah gerakannya (pantulan cahaya saat kaca bergeser). */
function playSheen(wrap: HTMLElement | null, beam: HTMLElement | null, dir: number) {
  if (!wrap || !beam || !dir) return;
  const [a, b] = dir > 0 ? [SHEEN_FROM, SHEEN_TO] : [SHEEN_TO, SHEEN_FROM];
  wrap.classList.add("is-on");
  beam.getAnimations().forEach((x) => x.cancel());
  const anim = beam.animate([{ transform: sheenTransform(a) }, { transform: sheenTransform(b) }], { duration: GLIDE_MS + 120, easing: GLIDE_EASE });
  anim.onfinish = () => wrap.classList.remove("is-on");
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
  const sheenWrap = useRef<HTMLSpanElement>(null);
  const sheenBeam = useRef<HTMLSpanElement>(null);
  // Pembiasan Liquid Glass (Chromium); browser lain tetap memakai kaca biasa
  const navGlass = useLiquidRefraction(navRef, { radius: 32, bezel: 16, scale: 36, blur: 2.2, lightIntensity: 0.6, rainbow: 0 });
  const lensGlass = useLiquidRefraction(lensGlassRef, { radius: 22, bezel: 18, scale: 44, blur: 0.8, dispersion: 0.45, lightIntensity: 1, magnify: 0.14 });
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
    // lensa langsung meluncur ke tab di bawah jari, dengan kilau cahaya searah gerakan
    if (lensRef.current) {
      const dir = Math.sign(positions.current[downIndex] - glide.to);
      glideTo(lensRef.current, positions.current[downIndex]);
      playSheen(sheenWrap.current, sheenBeam.current, dir);
    }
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
        // kilau mengikuti posisi lensa di sepanjang bar saat digeser
        const { min, max } = bounds();
        const t = max > min ? (cur.x - min) / (max - min) : 0;
        sheenBeam.current?.getAnimations().forEach((a) => a.cancel());
        sheenWrap.current?.classList.add("is-on");
        if (sheenBeam.current) sheenBeam.current.style.transform = sheenTransform(SHEEN_FROM + t * (SHEEN_TO - SHEEN_FROM));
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
    if (lensRef.current) {
      const dir = Math.sign(positions.current[idx] - glide.to);
      glideTo(lensRef.current, positions.current[idx]);
      if (dir) playSheen(sheenWrap.current, sheenBeam.current, dir);
      else sheenWrap.current?.classList.remove("is-on");
    }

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
      className="liquid-glass relative rounded-[32px] px-2 py-2 flex items-center gap-1 pointer-events-auto text-foreground touch-none select-none [--lg-bg:rgba(255,255,255,0.1)] [--lg-bg-2:rgba(255,255,255,0.06)] dark:[--lg-bg:rgba(20,22,24,0.18)] dark:[--lg-bg-2:rgba(20,22,24,0.12)] [--lg-shadow:0_10px_28px_-8px_rgba(15,41,33,0.2),inset_0_0_0_1px_rgba(255,255,255,0.7)] dark:[--lg-shadow:0_12px_30px_-8px_rgba(0,0,0,0.5),inset_0_0_0_1px_rgba(255,255,255,0.28)]"
      style={navGlass}
    >
      {/* pantulan cahaya saat konten di belakang navbar digulir */}
      <ScrollSheen />
      {/* Lensa: posisinya diatur lewat transform (GPU), bukan render React */}
      <div
        ref={lensRef}
        aria-hidden
        className="absolute top-2 bottom-2 left-0 pointer-events-none will-change-transform"
        style={{ width: itemWidth || 64, opacity: hasActive && itemWidth ? 1 : 0, zIndex: dragging ? 20 : 0, transition: "opacity 0.2s" }}
      >
        <motion.div className="absolute inset-0 rounded-[22px]" animate={{ scale: dragging ? 1.08 : 1 }} transition={ios.snappy}>
          {/* Warna aktif: memudar saat jari menggeser, berganti jadi kaca bening */}
          <motion.div
            className="absolute inset-0 rounded-[22px] bg-gradient-to-r from-[#076653] to-[#9DB51E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_6px_16px_-4px_rgba(7,102,83,0.5)]"
            animate={{ opacity: dragging ? 0 : 1 }}
            transition={{ duration: 0.18 }}
          />
          <motion.div
            ref={lensGlassRef}
            className={`liquid-glass absolute inset-0 rounded-[22px] [--lg-shadow:0_10px_28px_-6px_rgba(7,102,83,0.45),0_0_0_1px_rgba(7,102,83,0.12)] ${
              lensGlass.backdropFilter
                ? "[--lg-bg:rgba(255,255,255,0.14)] [--lg-bg-2:rgba(255,255,255,0.04)]"
                : "[--lg-bg:rgba(255,255,255,0.55)] [--lg-bg-2:rgba(255,255,255,0.2)] dark:[--lg-bg:rgba(255,255,255,0.2)] dark:[--lg-bg-2:rgba(255,255,255,0.06)]"
            }`}
            style={lensGlass}
            animate={{ opacity: dragging ? 1 : 0 }}
            transition={{ duration: 0.18 }}
          />
          {/* pantulan cahaya yang menyapu lensa saat bergeser */}
          <span className="absolute inset-0 rounded-[22px] overflow-hidden">
            <LightSheen ref={sheenBeam} wrapRef={sheenWrap} />
          </span>
        </motion.div>
      </div>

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
            <span className={`flex transition-transform duration-200 ${dragging && isShown ? "scale-110 -translate-y-px" : ""}`}>
              <item.icon className="w-5 h-5 glass-halo-icon" strokeWidth={isShown ? 2.5 : 2} />
            </span>
            <span className={`text-[10px] font-semibold tracking-tight ${onColor ? "" : "glass-halo"}`}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default LiquidTabBar;
