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
import { GLASS_QUALITY_EVENT, initGlassQuality, isGlassLite } from "@/lib/glassQuality";

type Preset = Omit<GlassParams, "radius">;

/** Preset per kelas, mengikuti panel Glass Figma (Light -45°, Refraction, Depth, Dispersion, Frost). */
export const GLASS_PRESETS: Record<string, Preset> = {
  // Kontrol (tombol, pil, header): kaca bening ala iOS 26 "clear" — hampir tanpa buram,
  // bentuknya datang dari lengkungan tepi & kilau cahaya
  "liquid-glass": { lightAngle: -45, lightIntensity: 1, refraction: 44, depth: 12, dispersion: 0.35, frost: 0.6, magnify: 0.07, rainbow: 0.15 },
  // Panel besar (sidebar, dialog, notifikasi): sedikit buram agar teks panjang tetap nyaman dibaca
  "liquid-glass-thick": { lightAngle: -45, lightIntensity: 0.95, refraction: 52, depth: 18, dispersion: 0.3, frost: 2.5, rainbow: 0.1 },
  // Kartu konten
  "liquid-glass-card": { lightAngle: -45, lightIntensity: 0.9, refraction: 48, depth: 16, dispersion: 0.25, frost: 1.5, rainbow: 0.12 },
  // Kaca berwarna (tombol utama)
  "liquid-glass-tint": { lightAngle: -45, lightIntensity: 1, refraction: 36, depth: 12, dispersion: 0.2, frost: 0.8, magnify: 0.05, rainbow: 0.13 },
};

const CLASSES = Object.keys(GLASS_PRESETS);
const SELECTOR = CLASSES.map((c) => `.${c}`).join(",");
/** Lewati elemen yang lebih besar dari ini (px²): filter layar penuh terlalu berat untuk HP. */
const MAX_AREA = 1100 * 900;
const MAX_SIDE = 2000;
/** Dispersion (pelangi tepi) butuh 3× pembiasan per kanal warna: berat bila dipakai banyak elemen
 *  sekaligus, jadi hanya dipakai elemen interaktif lewat useLiquidRefraction (lensa, toggle, tombol hati). */
const DISPERSION_MAX_AREA = 0;
const MAGNIFY_MAX_AREA = 40000;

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
  // Kontrol kecil (tombol, pil) jadi lensa cembung: latar di dalamnya tampak sedikit diperbesar
  const magnify = w * h <= MAGNIFY_MAX_AREA ? preset.magnify ?? 0 : 0;
  const id = acquireGlassFilter(w, h, { ...preset, dispersion, magnify, radius });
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

/**
 * Mode diagnosa: buka halaman dengan `?glass=debug` untuk melihat apakah perangkat mendukung
 * pembiasan dan berapa elemen kaca yang aktif.
 */
function showDiagnostics() {
  const box = document.createElement("div");
  box.style.cssText =
    "position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:9999;padding:10px 12px;border-radius:14px;" +
    "background:rgba(0,0,0,.78);color:#fff;font:11px/1.45 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none";
  document.body.appendChild(box);
  const render = () => {
    const ua = navigator.userAgent;
    box.textContent = [
      `Pembiasan aktif: ${supportsRefraction() ? "YA" : "TIDAK"} · Mode kaca: ${isGlassLite() ? "ringan" : "penuh"}`,
      `CSS backdrop-filter url(): ${CSS.supports("backdrop-filter", "url(#x) blur(1px)")}`,
      `Kurangi transparansi (sistem): ${window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches}`,
      `Elemen kaca aktif: ${document.querySelectorAll("[data-lg-on]").length} · filter: ${document.querySelectorAll("#liquid-glass-filters filter").length}`,
      `Layar: ${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
      `Browser: ${(ua.match(/(Chrome|CriOS|Version|Firefox|SamsungBrowser)\/[\d.]+/g) ?? []).join(" ")}${/; wv\)/.test(ua) ? " (WebView/APK)" : ""}`,
    ].join("\n");
  };
  render();
  window.setInterval(render, 1500);
}

let started = false;
let mo: MutationObserver | null = null;

/** Lepas semua efek (mode kaca ringan). */
function stop() {
  if (!started) return;
  started = false;
  mo?.disconnect();
  mo = null;
  for (const el of [...tracked.keys()]) {
    untrack(el);
    el.style.removeProperty("backdrop-filter");
    el.style.removeProperty("-webkit-backdrop-filter");
    el.removeAttribute("data-lg-on");
  }
  ro?.disconnect();
  ro = null;
  document.documentElement.classList.remove("lg-refract");
}

export function initLiquidGlass() {
  if (typeof window === "undefined") return;
  if (new URLSearchParams(location.search).get("glass") === "debug") {
    if (document.body) showDiagnostics();
    else window.addEventListener("DOMContentLoaded", showDiagnostics, { once: true });
  }
  initGlassQuality();
  window.addEventListener(GLASS_QUALITY_EVENT, () => (supportsRefraction() ? start() : stop()));
  start();
}

function start() {
  if (started || !supportsRefraction()) return;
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
  mo = new MutationObserver((records) => {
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

