/**
 * Pasang efek Glass (pembiasan + kilau + dispersi) secara otomatis ke semua elemen kaca:
 * .liquid-glass, .liquid-glass-thick, .liquid-glass-card, .liquid-glass-tint.
 *
 * Setiap kelas punya "preset" seperti panel efek Glass di Figma. Elemen dengan ukuran & radius
 * sama memakai filter yang sama. Elemen sangat besar dilewati (tetap kaca buram biasa) agar ringan.
 * Tambahkan `data-lg-skip` pada elemen untuk melewatinya, atau gunakan useLiquidRefraction
 * untuk pengaturan sendiri.
 */
import { acquireGlassFilter, glassValue, releaseGlassFilter, supportsRefraction, type GlassParams } from "@/lib/liquidRefraction";

type Preset = Omit<GlassParams, "radius">;

/** Preset per kelas, mengikuti panel Glass Figma (Light -45°, Refraction, Depth, Dispersion, Frost). */
export const GLASS_PRESETS: Record<string, Preset> = {
  // Kontrol (tombol, pil, header): kaca bening ala iOS 26 "clear" — hampir tanpa buram,
  // bentuknya datang dari lengkungan tepi & kilau cahaya
  "liquid-glass": { lightAngle: -45, lightIntensity: 1, refraction: 64, depth: 22, dispersion: 0.35, frost: 0.6 },
  // Panel besar (sidebar, dialog, notifikasi): sedikit buram agar teks panjang tetap nyaman dibaca
  "liquid-glass-thick": { lightAngle: -45, lightIntensity: 0.95, refraction: 70, depth: 28, dispersion: 0.3, frost: 2.5 },
  // Kartu konten
  "liquid-glass-card": { lightAngle: -45, lightIntensity: 0.9, refraction: 56, depth: 24, dispersion: 0.25, frost: 1.5 },
  // Kaca berwarna (tombol utama)
  "liquid-glass-tint": { lightAngle: -45, lightIntensity: 1, refraction: 48, depth: 18, dispersion: 0.2, frost: 0.8 },
};

const CLASSES = Object.keys(GLASS_PRESETS);
const SELECTOR = CLASSES.map((c) => `.${c}`).join(",");
/** Lewati elemen yang lebih besar dari ini (px²): filter layar penuh terlalu berat untuk HP. */
const MAX_AREA = 1100 * 900;
const MAX_SIDE = 2000;
/** Dispersion (pelangi tepi) butuh 3× pembiasan per kanal warna: berat bila dipakai banyak elemen
 *  sekaligus, jadi hanya dipakai elemen interaktif lewat useLiquidRefraction (lensa, toggle, tombol hati). */
const DISPERSION_MAX_AREA = 0;

type Tracked = { id: string | null; key: string };
const tracked = new Map<HTMLElement, Tracked>();
let ro: ResizeObserver | null = null;

function presetFor(el: HTMLElement): Preset | null {
  // kelas paling spesifik menang (tint/thick/card di atas glass biasa)
  for (const c of ["liquid-glass-tint", "liquid-glass-thick", "liquid-glass-card", "liquid-glass"]) {
    if (el.classList.contains(c)) return GLASS_PRESETS[c];
  }
  return null;
}

function radiusOf(el: HTMLElement, w: number, h: number) {
  const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return Math.min(r, w / 2, h / 2);
}

function apply(el: HTMLElement) {
  const t = tracked.get(el);
  if (!t) return;
  const preset = presetFor(el);
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  const skip = !preset || el.dataset.lgManual || el.hasAttribute("data-lg-skip") || !w || !h || w * h > MAX_AREA || w > MAX_SIDE || h > MAX_SIDE;
  if (skip) {
    if (t.id) {
      releaseGlassFilter(t.id);
      el.style.removeProperty("backdrop-filter");
      el.style.removeProperty("-webkit-backdrop-filter");
      el.removeAttribute("data-lg-on");
      t.id = null;
      t.key = "";
    }
    return;
  }
  const radius = Math.round(radiusOf(el, w, h));
  const key = `${w}x${h}r${radius}:${CLASSES.find((c) => GLASS_PRESETS[c] === preset)}`;
  if (key === t.key) return;
  const dispersion = w * h <= DISPERSION_MAX_AREA ? preset.dispersion : 0;
  const id = acquireGlassFilter(w, h, { ...preset, dispersion, radius });
  if (t.id) releaseGlassFilter(t.id);
  t.id = id;
  t.key = key;
  const value = `${glassValue(id)} brightness(1.04)`;
  el.style.setProperty("backdrop-filter", value);
  el.style.setProperty("-webkit-backdrop-filter", value);
  el.setAttribute("data-lg-on", "");
}

function track(el: HTMLElement) {
  if (tracked.has(el) || el.dataset.lgManual) return;
  tracked.set(el, { id: null, key: "" });
  ro?.observe(el);
  apply(el);
}

function untrack(el: HTMLElement) {
  const t = tracked.get(el);
  if (!t) return;
  if (t.id) releaseGlassFilter(t.id);
  tracked.delete(el);
  ro?.unobserve(el);
}

function scan(root: ParentNode) {
  if (root instanceof HTMLElement && root.matches(SELECTOR)) track(root);
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach(track);
}

let started = false;
export function initLiquidGlass() {
  if (started || typeof window === "undefined" || !supportsRefraction()) return;
  started = true;
  // Kaca boleh lebih bening karena pembiasan & kilau kini memberi bentuk (lihat index.css)
  document.documentElement.classList.add("lg-refract");

  ro = new ResizeObserver((entries) => {
    for (const e of entries) apply(e.target as HTMLElement);
  });

  // Hanya proses bagian yang berubah agar tetap ringan saat animasi
  let pending = false;
  let removed = false;
  const added = new Set<ParentNode>();
  const changed = new Set<HTMLElement>();
  const flush = () => {
    pending = false;
    if (removed) for (const el of tracked.keys()) if (!el.isConnected) untrack(el);
    removed = false;
    added.forEach((n) => (n as Node).isConnected && scan(n));
    changed.forEach((el) => {
      if (!el.isConnected) return;
      if (el.matches(SELECTOR)) {
        if (tracked.has(el)) apply(el);
        else track(el);
      } else untrack(el);
    });
    added.clear();
    changed.clear();
  };
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "childList") {
        r.addedNodes.forEach((n) => n instanceof HTMLElement && added.add(n));
        if (r.removedNodes.length) removed = true;
      } else if (r.target instanceof HTMLElement) changed.add(r.target);
    }
    if (!pending) {
      pending = true;
      requestAnimationFrame(flush);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  scan(document.body);
}

