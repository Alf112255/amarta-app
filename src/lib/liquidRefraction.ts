/**
 * Liquid Glass dengan pembiasan cahaya (refraction), meniru material iOS 26.
 *
 * Cara kerja: untuk setiap elemen kaca dibuat "peta perpindahan" (displacement map) sesuai
 * ukuran & sudut membulatnya. Di dekat tepi, piksel latar diambil dari arah luar sehingga
 * konten di sekitar kaca tampak melengkung masuk ke tepinya seperti lewat kaca tebal. Peta dipasang sebagai filter
 * SVG pada `backdrop-filter`.
 *
 * `backdrop-filter: url(...)` saat ini hanya didukung browser berbasis Chromium (Chrome, Edge,
 * Chrome Android, Samsung Internet). Di Safari & Firefox elemen tetap memakai kaca biasa
 * (kelas .liquid-glass) tanpa pembiasan.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from "react";

let supportCache: boolean | null = null;
export function supportsRefraction(): boolean {
  if (supportCache !== null) return supportCache;
  if (typeof window === "undefined" || typeof CSS === "undefined") return (supportCache = false);
  const ua = navigator.userAgent;
  const chromium = /Chrome\/|Chromium\/|Edg\//.test(ua) && !/Firefox\//.test(ua);
  const reduced = window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches;
  supportCache = chromium && !reduced && CSS.supports("backdrop-filter", "url(#x) blur(1px)");
  return supportCache;
}

/**
 * Peta perpindahan untuk persegi membulat w x h dengan radius r.
 * Kanal merah = geser horizontal, hijau = geser vertikal (128 = tidak bergeser).
 */
export function buildDisplacementMap(w: number, h: number, r: number, bezel: number, scale: number): string {
  const maxShift = scale / 2; // geser maksimum feDisplacementMap (px)
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // jarak bertanda ke tepi persegi membulat (negatif = di dalam)
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const qx = Math.abs(px) - (hw - rad);
      const qy = Math.abs(py) - (hh - rad);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const dist = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rad;
      // arah normal (menuju tepi terdekat)
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(ox, oy) || 1;
        nx = (ox / len) * Math.sign(px);
        ny = (oy / len) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);

      const inside = -dist; // 0 di tepi, membesar ke dalam
      let mag = 0;
      if (inside >= 0 && inside < bezel) {
        const t = 1 - inside / bezel; // 1 di tepi -> 0 di dalam
        const curve = t * t * (3 - 2 * t); // lengkung halus (smoothstep)
        // Jangan mengambil piksel di luar batas kaca (browser tidak menyediakan latar di sana):
        // geser keluar dibatasi sejauh jarak ke tepi -> pita tepi tampak meregang seperti lensa.
        mag = Math.min(curve * maxShift, inside) / maxShift;
      }
      const i = (y * w + x) * 4;
      // ambil latar dari arah LUAR: konten di sekitar kaca tampak melengkung masuk ke tepinya
      // (seperti lensa tebal / material Liquid Glass iOS)
      img.data[i] = 128 + nx * mag * 127;
      img.data[i + 1] = 128 + ny * mag * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

// ------------------------------------------------------------------ wadah filter bersama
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

function writeFilter(id: string, w: number, h: number, map: string, scale: number, blur: number) {
  const host = filterHost();
  let filter: Element | null = document.getElementById(id);
  if (!filter) {
    filter = document.createElementNS(SVG_NS, "filter");
    filter.id = id;
    host.appendChild(filter);
  }
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", String(w));
  filter.setAttribute("height", String(h));
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("primitiveUnits", "userSpaceOnUse");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.innerHTML = `
    <feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="soft"/>
    <feDisplacementMap in="soft" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="bent"/>
    <feColorMatrix in="bent" type="saturate" values="1.5"/>`;
}

type Options = {
  /** radius sudut elemen dalam px (gunakan setengah tinggi untuk bentuk pil/bulat) */
  radius: number;
  /** lebar area tepi yang membiaskan cahaya (px) */
  bezel?: number;
  /** kekuatan pembiasan (px) */
  scale?: number;
  /** blur latar (px) */
  blur?: number;
};

/**
 * Pasang pembiasan Liquid Glass pada elemen. Mengembalikan style untuk elemen tersebut
 * (kosong jika browser tidak mendukung, sehingga kaca biasa tetap dipakai).
 */
export function useLiquidRefraction<T extends HTMLElement>(ref: RefObject<T>, { radius, bezel = 18, scale = 46, blur = 3 }: Options): CSSProperties {
  const reactId = useId();
  const id = `lg-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [ready, setReady] = useState(false);
  const lastSize = useRef("");

  useEffect(() => {
    const el = ref.current;
    if (!el || !supportsRefraction()) return;
    const apply = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const key = `${w}x${h}`;
      if (key === lastSize.current) return;
      lastSize.current = key;
      writeFilter(id, w, h, buildDisplacementMap(w, h, radius, Math.min(bezel, w / 2, h / 2), scale), scale, blur);
      setReady(true);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.getElementById(id)?.remove();
    };
  }, [ref, id, radius, bezel, scale, blur]);

  if (!ready) return {};
  const value = `url(#${id}) brightness(1.06)`;
  return { backdropFilter: value, WebkitBackdropFilter: value };
}
