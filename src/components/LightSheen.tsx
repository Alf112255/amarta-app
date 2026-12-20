import { forwardRef, useEffect, useRef } from "react";
import { useScrolling } from "@/lib/useScrolling";

/**
 * Pantulan cahaya pada kaca, seperti iOS: kilau lembut bersemu jingga → putih → biru yang menyapu
 * permukaan kaca saat kaca bergeser / konten di belakangnya digulir, lalu memudar saat diam.
 * Hanya transform & opacity, jadi dikerjakan GPU.
 */

/** Posisi kilau (dalam % lebar kilau) dari -110 (di luar kiri) sampai 160 (di luar kanan). */
export const SHEEN_FROM = -110;
export const SHEEN_TO = 160;

export const sheenTransform = (pct: number) => `translate3d(${pct}%,0,0) skewX(-14deg)`;

/** Lapisan kilau polos; posisinya diatur dari luar lewat ref ke elemen kilau. */
export const LightSheen = forwardRef<HTMLSpanElement, { on?: boolean; wrapRef?: React.Ref<HTMLSpanElement> }>(function LightSheen({ on, wrapRef }, beamRef) {
  return (
    <span ref={wrapRef} aria-hidden className={`light-sheen ${on ? "is-on" : ""}`}>
      <span ref={beamRef} className="sheen-beam" />
    </span>
  );
});

/** Kilau yang mengikuti guliran halaman: turun → kilau bergerak ke kanan, naik → ke kiri. */
export function ScrollSheen() {
  const scrolling = useScrolling();
  const beam = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    let y = 0;
    const span = SHEEN_TO - SHEEN_FROM;
    const onScroll = (e: Event) => {
      const t = e.target as HTMLElement | Document;
      y = t instanceof HTMLElement ? t.scrollTop : window.scrollY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // gelombang segitiga: kilau menyapu bolak-balik seiring guliran (tanpa lompatan)
        const p = (y * 0.55) % (span * 2);
        const pct = SHEEN_FROM + (p < span ? p : span * 2 - p);
        if (beam.current) beam.current.style.transform = sheenTransform(pct);
      });
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      cancelAnimationFrame(frame);
    };
  }, []);

  return <LightSheen ref={beam} on={scrolling} />;
}
