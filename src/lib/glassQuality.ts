/**
 * Kualitas efek kaca: "full" (pembiasan SVG + kilau, bawaan) atau "lite" (kaca buram biasa,
 * blur lebih ringan) untuk HP yang terasa patah-patah. Hanya berubah bila pengguna memilihnya
 * sendiri di halaman Profil — tidak pernah berganti otomatis di tengah pemakaian.
 */
export type GlassPreference = "full" | "lite";

const KEY = "amarta_glass_quality";
export const GLASS_QUALITY_EVENT = "amarta:glass-quality";

export function getGlassPreference(): GlassPreference {
  try {
    return localStorage.getItem(KEY) === "lite" ? "lite" : "full";
  } catch {
    return "full";
  }
}

export function isGlassLite(): boolean {
  if (typeof window === "undefined") return false;
  return getGlassPreference() === "lite";
}

/** Simpan pilihan pengguna dan terapkan langsung. */
export function setGlassPreference(pref: GlassPreference) {
  try {
    if (pref === "full") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* penyimpanan tidak tersedia: tetap terapkan untuk sesi ini */
  }
  document.documentElement.classList.toggle("lg-lite", pref === "lite");
  window.dispatchEvent(new CustomEvent(GLASS_QUALITY_EVENT, { detail: { lite: pref === "lite" } }));
}

/** Pasang kelas awal sesuai pilihan yang tersimpan. */
export function initGlassQuality() {
  if (typeof window === "undefined") return;
  document.documentElement.classList.toggle("lg-lite", isGlassLite());
}
