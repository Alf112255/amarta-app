/**
 * Liquid Glass dengan pembiasan cahaya, mengikuti model efek "Glass" di Figma:
 *
 *   Light angle / intensity  – kilau cahaya di tepi kaca dari arah tertentu (dan pantulan lemah di sisi seberang)
 *   Refraction               – seberapa kuat latar dibelokkan di tepi kaca
 *   Depth                    – tebal tepi kaca (lebar area yang membiaskan)
 *   Dispersion               – pelangi tipis di tepi (merah/biru dibelokkan beda), seperti prisma
 *   Frost                    – buram latar; tipis = cair & bening, tebal = kaca es (frosted)
 *
 * Cara kerja: untuk setiap ukuran & radius sudut dibuat "peta perpindahan" (displacement map) dan
 * "peta kilau" (specular map) di <canvas>, lalu dipasang sebagai filter SVG pada `backdrop-filter`.
 * Filter dengan ukuran & pengaturan sama dipakai bersama (hemat memori).
 *
 * `backdrop-filter: url(...)` saat ini hanya didukung browser berbasis Chromium (Chrome, Edge,
 * Chrome Android, Samsung Internet, aplikasi Android). Di Safari & Firefox elemen tetap memakai
 * kaca biasa (kelas .liquid-glass) tanpa pembiasan.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { GLASS_QUALITY_EVENT, isGlassLite } from "@/lib/glassQuality";

let supportCache: boolean | null = null;
/** Browser mendukung pembiasan DAN mode kaca tidak sedang "ringan" (lihat lib/glassQuality). */
export function supportsRefraction(): boolean {
  return browserSupportsRefraction() && !isGlassLite();
}

export function browserSupportsRefraction(): boolean {
  if (supportCache !== null) return supportCache;
  if (typeof window === "undefined" || typeof CSS === "undefined") return (supportCache = false);
  const ua = navigator.userAgent;
  const chromium = /Chrome\/|Chromium\/|Edg\//.test(ua) && !/Firefox\//.test(ua);
  const reduced = window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches;
  supportCache = chromium && !reduced && CSS.supports("backdrop-filter", "url(#x) blur(1px)");
  return supportCache;
}

export type GlassParams = {
  /** radius sudut (px) */
  radius: number;
  /** tebal tepi kaca yang membiaskan (px) */
  depth: number;
  /** kekuatan pembiasan (px) */
  refraction: number;
  /** pelangi di tepi, 0–1 (bagian dari refraction) */
  dispersion: number;
  /** buram latar (px) */
  frost: number;
  /** arah cahaya dalam derajat (-45 = dari kiri atas, seperti default Figma) */
  lightAngle: number;
  /** kekuatan kilau tepi, 0–1 */
  lightIntensity: number;
  /** kejenuhan warna latar */
  saturation?: number;
  /** efek lensa cembung: latar di tengah kaca diperbesar (0–0.2), seperti kontrol kaca iOS */
  magnify?: number;
  /** pita pelangi tipis di tepi (cahaya terurai seperti prisma), 0–1 */
  rainbow?: number;
};

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** Warna spektrum untuk posisi 0..1 (merah -> kuning -> hijau -> sian -> biru -> ungu). */
export function spectrum(u: number): [number, number, number] {
  const h = Math.max(0, Math.min(1, u)) * 280; // derajat hue, berhenti di ungu
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  // saturasi penuh, kecerahan 0.5 (hsl) lalu dicerahkan sedikit agar tampak seperti cahaya
  return [f(0), f(8), f(4)].map((c) => Math.min(1, c * 0.85 + 0.25)) as [number, number, number];
}

/** Jarak bertanda ke tepi persegi membulat & arah normalnya (menuju tepi terdekat). */
function sdf(x: number, y: number, hw: number, hh: number, rad: number) {
  const px = x - hw;
  const py = y - hh;
  const qx = Math.abs(px) - (hw - rad);
  const qy = Math.abs(py) - (hh - rad);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const dist = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rad;
  let nx = 0;
  let ny = 0;
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(ox, oy) || 1;
    nx = (ox / len) * Math.sign(px);
    ny = (oy / len) * Math.sign(py);
  } else if (qx > qy) nx = Math.sign(px);
  else ny = Math.sign(py);
  return { inside: -dist, nx, ny };
}

/**
 * Peta perpindahan (R = geser horizontal, G = geser vertikal, 128 = diam) dan peta kilau
 * (putih dengan alfa = kekuatan cahaya) untuk persegi membulat w × h.
 */
export function buildGlassMaps(w: number, h: number, p: GlassParams): { displacement: string; specular: string; zoom?: string } {
  const disp = document.createElement("canvas");
  const spec = document.createElement("canvas");
  disp.width = spec.width = w;
  disp.height = spec.height = h;
  const dctx = disp.getContext("2d");
  const sctx = spec.getContext("2d");
  if (!dctx || !sctx) return { displacement: "", specular: "" };
  const dimg = dctx.createImageData(w, h);
  // Peta pembesaran terpisah: diterapkan sekali untuk semua kanal warna, sehingga isi lensa
  // membesar tanpa pecah warna; dispersi (chromatic aberration) hanya terjadi di tepi yang melengkung.
  const zcan = document.createElement("canvas");
  zcan.width = w;
  zcan.height = h;
  const zctx = zcan.getContext("2d");
  const zimg = zctx ? zctx.createImageData(w, h) : null;
  const simg = sctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(p.radius, hw, hh);
  const depth = Math.max(1, Math.min(p.depth, hw, hh));
  // Kanal merah dibelokkan paling jauh saat ada dispersion: batasi peta untuk kanal terkuat itu
  const maxShift = (p.refraction * (1 + Math.max(0, Math.min(1, p.dispersion)) * 0.5)) / 2;
  // (pergeseran lensa cembung terbesar = setengah ukuran × magnify; harus muat dalam skala peta)
  const zoom = Math.max(0, Math.min(0.25, p.magnify ?? 0));
  const rainbow = Math.max(0, Math.min(1, p.rainbow ?? 0));
  const bandW = Math.max(2.5, Math.min(6, depth * 0.4)); // lebar pita pelangi (px)
  const a = (p.lightAngle * Math.PI) / 180;
  const lx = Math.cos(a);
  const ly = Math.sin(a);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const { inside, nx, ny } = sdf(x + 0.5, y + 0.5, hw, hh, rad);
      const i = (y * w + x) * 4;
      let mag = 0;
      let light = 0;
      let cr = 1;
      let cg = 1;
      let cb = 1;
      if (inside >= 0 && inside < depth) {
        const t = 1 - inside / depth; // 1 di tepi -> 0 di dalam
        // Pembiasan: kuat di tepi, halus ke dalam. Dibatasi jarak ke tepi agar tidak mengambil
        // piksel di luar kaca (browser tidak menyediakan latar di sana).
        // Seperti tepi lensa cembung: latar diambil dari arah DALAM, makin kuat ke tepi, sehingga
        // konten di tepi tampak melengkung & terdorong keluar. Tidak pernah mengambil piksel di
        // luar kaca (yang membuat goresan/smear), dan dibatasi agar tidak melewati pusat.
        mag = maxShift ? -Math.min(smoothstep(t) * maxShift, Math.max(0, Math.min(hw, hh) - 1)) / maxShift : 0;
        // Kilau: sisi yang menghadap cahaya terang, sisi seberang memantul lemah
        const facing = nx * lx + ny * ly;
        const rim = Math.pow(t, 2.4);
        light = rim * (Math.max(0, facing) ** 1.6 + 0.35 * Math.max(0, -facing) ** 1.6);
        // garis tepi tipis yang selalu sedikit bercahaya (seperti tepi kaca asli)
        if (inside < 1.2) light = Math.max(light, 0.32);
        // Pita pelangi tipis tepat di dalam tepi: merah di luar -> ungu di dalam, paling terang
        // di sisi yang terkena cahaya & sisi seberangnya (seperti dispersi pada kaca iOS)
        if (rainbow && inside >= 0.6 && inside < bandW) {
          const u = (inside - 0.6) / (bandW - 0.6);
          const bell = Math.sin(Math.PI * u);
          const lit = 0.12 + 0.88 * Math.abs(facing) ** 1.5;
          const k = rainbow * bell * lit;
          if (k > 0.02) {
            const [r, g, b] = spectrum(u);
            const total = light + k;
            cr = (light + k * r) / total;
            cg = (light + k * g) / total;
            cb = (light + k * b) / total;
            light = Math.min(1, total);
          }
        }
      }
      // Lensa cembung: ambil latar sedikit lebih dekat ke pusat -> isi kaca tampak diperbesar
      const sx = nx * mag;
      const sy = ny * mag;
      if (zimg) {
        const zx = zoom && inside >= 0 ? -((x + 0.5 - hw) * zoom) / zoomHalf(w, h, zoom) : 0;
        const zy = zoom && inside >= 0 ? -((y + 0.5 - hh) * zoom) / zoomHalf(w, h, zoom) : 0;
        zimg.data[i] = clampByte(128 + zx * 127);
        zimg.data[i + 1] = clampByte(128 + zy * 127);
        zimg.data[i + 2] = 128;
        zimg.data[i + 3] = 255;
      }
      dimg.data[i] = clampByte(128 + sx * 127);
      dimg.data[i + 1] = clampByte(128 + sy * 127);
      dimg.data[i + 2] = 128;
      dimg.data[i + 3] = 255;
      simg.data[i] = clampByte(cr * 255);
      simg.data[i + 1] = clampByte(cg * 255);
      simg.data[i + 2] = clampByte(cb * 255);
      simg.data[i + 3] = Math.round(Math.min(1, light * p.lightIntensity) * 235);
    }
  }
  dctx.putImageData(dimg, 0, 0);
  sctx.putImageData(simg, 0, 0);
  let zoomMap: string | undefined;
  if (zoom && zctx && zimg) {
    zctx.putImageData(zimg, 0, 0);
    zoomMap = zcan.toDataURL("image/png");
  }
  return { displacement: disp.toDataURL("image/png"), specular: spec.toDataURL("image/png"), zoom: zoomMap };
}

/** Setengah skala peta pembesaran (pergeseran terbesar = setengah ukuran × zoom). */
function zoomHalf(w: number, h: number, zoom: number) {
  return Math.max(1, (Math.max(w, h) / 2) * zoom);
}

// ------------------------------------------------------------------ filter bersama
const SVG_NS = "http://www.w3.org/2000/svg";
function filterHost(): SVGSVGElement {
  let host = document.getElementById("liquid-glass-filters") as unknown as SVGSVGElement | null;
  if (!host) {
    host = document.createElementNS(SVG_NS, "svg");
    host.id = "liquid-glass-filters";
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("width", "0");
    host.setAttribute("height", "0");
    host.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    document.body.appendChild(host);
  }
  return host;
}

/** Isi <filter> SVG: frost -> pembiasan (per kanal warna bila ada dispersion) -> saturasi -> kilau. */
export function filterMarkup(w: number, h: number, maps: { displacement: string; specular: string; zoom?: string }, p: GlassParams) {
  const d = Math.max(0, Math.min(1, p.dispersion));
  const s = p.refraction * (1 + d * 0.5); // skala peta = kanal terkuat (lihat buildGlassMaps)
  const sat = p.saturation ?? 1.6;
  const channel = (scale: number, row: string, name: string) =>
    `<feDisplacementMap in="soft" in2="map" scale="${scale.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="${name}d"/>` +
    `<feColorMatrix in="${name}d" type="matrix" values="${row} 0 0 0 1 0" result="${name}"/>`;
  const bend =
    d > 0.01
      ? channel(s, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0", "r") +
        channel(s / (1 + d * 0.5), "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0", "g") +
        channel((s * (1 - d * 0.5)) / (1 + d * 0.5), "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0", "b") +
        `<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen" result="bent"/>`
      : `<feDisplacementMap in="soft" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="bent"/>`;
  return (
    `<feImage href="${maps.displacement}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
    (maps.zoom
      ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${p.frost}" edgeMode="duplicate" result="blurred"/>` +
        `<feImage href="${maps.zoom}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="zmap"/>` +
        `<feDisplacementMap in="blurred" in2="zmap" scale="${(2 * zoomHalf(w, h, Math.max(0, Math.min(0.25, p.magnify ?? 0)))).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="soft"/>`
      : `<feGaussianBlur in="SourceGraphic" stdDeviation="${p.frost}" edgeMode="duplicate" result="soft"/>`) +
    bend +
    `<feColorMatrix in="bent" type="saturate" values="${sat}" result="sat"/>` +
    `<feImage href="${maps.specular}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="spec"/>` +
    `<feComposite in="spec" in2="sat" operator="over"/>`
  );
}

type Entry = { id: string; refs: number };
const filters = new Map<string, Entry>();
let seq = 0;

const keyOf = (w: number, h: number, p: GlassParams) =>
  [w, h, p.radius, p.depth, p.refraction, p.dispersion, p.frost, p.lightAngle, p.lightIntensity, p.saturation ?? "", p.magnify ?? 0, p.rainbow ?? 0].join("|");

/** Ambil (atau buat) filter untuk ukuran & pengaturan ini. Kembalikan id-nya. */
export function acquireGlassFilter(w: number, h: number, p: GlassParams): string {
  const key = keyOf(w, h, p);
  const hit = filters.get(key);
  if (hit) {
    hit.refs++;
    return hit.id;
  }
  const id = `lg-f${++seq}`;
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.id = id;
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", String(w));
  filter.setAttribute("height", String(h));
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("primitiveUnits", "userSpaceOnUse");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.innerHTML = filterMarkup(w, h, buildGlassMaps(w, h, p), p);
  filterHost().appendChild(filter);
  filters.set(key, { id, refs: 1 });
  return id;
}

export function releaseGlassFilter(id: string) {
  for (const [key, e] of filters) {
    if (e.id !== id) continue;
    if (--e.refs <= 0) {
      filters.delete(key);
      // tunda sedikit: elemen yang hanya berubah ukuran sebentar bisa memakai ulang
      window.setTimeout(() => {
        if (![...filters.values()].some((f) => f.id === id)) document.getElementById(id)?.remove();
      }, 1500);
    }
    return;
  }
}

export const glassValue = (id: string) => `url(#${id})`;

// ------------------------------------------------------------------ hook untuk elemen khusus
type HookOptions = {
  radius: number;
  /** tebal tepi (Depth) */
  bezel?: number;
  /** kekuatan pembiasan (Refraction) */
  scale?: number;
  /** buram latar (Frost) */
  blur?: number;
  dispersion?: number;
  lightAngle?: number;
  lightIntensity?: number;
  /** lensa cembung (0–0.2) */
  magnify?: number;
  /** pita pelangi di tepi (0–1) */
  rainbow?: number;
};

/**
 * Pasang pembiasan Liquid Glass dengan pengaturan sendiri pada elemen (dipakai oleh tab bar,
 * lensa, toggle, dll.). Elemen ini dilewati oleh pemasangan otomatis. Mengembalikan style untuk
 * elemen tersebut (kosong jika browser tidak mendukung, sehingga kaca biasa tetap dipakai).
 */
export function useLiquidRefraction<T extends HTMLElement>(
  ref: RefObject<T>,
  { radius, bezel = 18, scale = 46, blur = 3, dispersion = 0, lightAngle = -45, lightIntensity = 0.85, magnify = 0, rainbow = 0.16 }: HookOptions,
): CSSProperties {
  const [id, setId] = useState<string | null>(null);
  const current = useRef<{ id: string; key: string } | null>(null);

  // Tandai sebelum pemasangan otomatis sempat memprosesnya
  useLayoutEffect(() => {
    if (ref.current) ref.current.dataset.lgManual = "1";
  }, [ref]);

  // Ikuti perubahan mode kaca (otomatis karena FPS rendah, atau dipilih pengguna di Profil)
  const [quality, setQuality] = useState(0);
  useEffect(() => {
    const onChange = () => setQuality((q) => q + 1);
    window.addEventListener(GLASS_QUALITY_EVENT, onChange);
    return () => window.removeEventListener(GLASS_QUALITY_EVENT, onChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !supportsRefraction()) {
      setId(null);
      return;
    }
    const params: GlassParams = { radius, depth: bezel, refraction: scale, dispersion, frost: blur, lightAngle, lightIntensity, magnify, rainbow };
    const apply = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const key = `${w}x${h}`;
      if (current.current?.key === key) return;
      const next = acquireGlassFilter(w, h, params);
      if (current.current) releaseGlassFilter(current.current.id);
      current.current = { id: next, key };
      el.setAttribute("data-lg-on", ""); // ikut lapisan bening (index.css)
      setId(next);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.removeAttribute("data-lg-on");
      if (current.current) releaseGlassFilter(current.current.id);
      current.current = null;
    };
  }, [ref, radius, bezel, scale, blur, dispersion, lightAngle, lightIntensity, magnify, rainbow, quality]);

  if (!id) return {};
  const value = `${glassValue(id)} brightness(1.05)`;
  return { backdropFilter: value, WebkitBackdropFilter: value };
}
