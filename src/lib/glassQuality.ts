/**
 * Kualitas efek kaca: "full" (pembiasan SVG + kilau) atau "lite" (kaca buram biasa, blur lebih ringan).
 *
 * Mode "auto" (bawaan) memilih "lite" bila perangkat tergolong lemah (inti CPU / RAM sedikit,
 * penghemat data aktif) atau bila animasi terukur patah-patah (FPS rendah) beberapa detik setelah
 * aplikasi dibuka. Pengguna bisa memilih sendiri di halaman Profil.
 */
export type GlassPreference = "auto" | "full" | "lite";

const KEY = "amarta_glass_quality";
export const GLASS_QUALITY_EVENT = "amarta:glass-quality";

let lite: boolean | null = null;

export function getGlassPreference(): GlassPreference {
  try {
    const v = localStorage.getItem(KEY);
    return v === "full" || v === "lite" ? v : "auto";
  } catch {
    return "auto";
  }
}

type NavigatorHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Perangkat yang kemungkinan besar kesulitan menjalankan efek kaca penuh. */
export function isLowEndDevice(nav: NavigatorHints = navigator as NavigatorHints): boolean {
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 4 || memory <= 3 || nav.connection?.saveData === true;
}

/** Rata-rata FPS dari jeda antar-frame (ms). Jeda sangat panjang (tab di latar) diabaikan. */
export function averageFps(intervals: number[]): number {
  const valid = intervals.filter((d) => d > 0 && d < 250);
  if (!valid.length) return 60;
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  return 1000 / mean;
}

export function isGlassLite(): boolean {
  if (lite !== null) return lite;
  if (typeof window === "undefined") return false;
  const pref = getGlassPreference();
  lite = pref === "lite" || (pref === "auto" && isLowEndDevice());
  return lite;
}

function apply(next: boolean) {
  lite = next;
  const root = document.documentElement;
  root.classList.toggle("lg-lite", next);
  window.dispatchEvent(new CustomEvent(GLASS_QUALITY_EVENT, { detail: { lite: next } }));
}

/** Simpan pilihan pengguna dan terapkan langsung. */
export function setGlassPreference(pref: GlassPreference) {
  try {
    if (pref === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* penyimpanan tidak tersedia: tetap terapkan untuk sesi ini */
  }
  lite = null;
  apply(isGlassLite());
}

/**
 * Pasang kelas awal & (pada mode auto) ukur kelancaran animasi selama beberapa detik.
 * Bila rata-rata di bawah ±45 FPS, beralih ke mode ringan.
 */
export function initGlassQuality() {
  if (typeof window === "undefined") return;
  document.documentElement.classList.toggle("lg-lite", isGlassLite());
  if (getGlassPreference() !== "auto" || isGlassLite()) return;

  const intervals: number[] = [];
  let last = 0;
  let frames = 0;
  const probe = (t: number) => {
    if (document.visibilityState === "visible" && last) intervals.push(t - last);
    last = t;
    if (++frames < 180) requestAnimationFrame(probe);
    else if (averageFps(intervals) < 45) apply(true);
  };
  // mulai setelah halaman pertama selesai dimuat agar pemuatan awal tidak dihitung
  window.setTimeout(() => requestAnimationFrame(probe), 1500);
}
