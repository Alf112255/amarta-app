import type { CSSProperties } from "react";
import { flushSync } from "react-dom";

/**
 * Perpindahan halaman yang "morph": elemen dengan nama transisi yang sama di halaman lama & baru
 * (mis. kartu fitur di dasbor ↔ judul halaman tujuan) berubah bentuk dari satu ke yang lain,
 * sisanya memudar lembut. Memakai View Transitions API browser (dikerjakan GPU); browser yang
 * belum mendukung langsung berpindah seperti biasa.
 */
type VTDocument = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

export function withViewTransition(update: () => void) {
  const doc = document as VTDocument;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    update();
    return;
  }
  const root = document.documentElement;
  root.classList.add("vt-active");
  const t = doc.startViewTransition(() => flushSync(update));
  t.finished.finally(() => root.classList.remove("vt-active"));
}

/** Halaman yang punya pasangan morph di dasbor. */
const MORPH_ROUTES = new Set(["/voice", "/chat", "/resilience", "/alerts", "/mood"]);

/** Gaya nama transisi untuk elemen yang ber-morph ke/dari halaman `path`. */
export function morphStyle(path: string): CSSProperties | undefined {
  if (!MORPH_ROUTES.has(path)) return undefined;
  return { viewTransitionName: `morph${path.replace(/\W/g, "-")}` } as CSSProperties;
}
