import { useEffect, useState } from "react";

/**
 * `true` selama pengguna sedang menggulir (scroll) di mana pun di halaman, lalu kembali `false`
 * sesaat setelah berhenti. Satu pendengar bersama untuk semua komponen (pasif, ringan).
 */
const IDLE_MS = 220;
const listeners = new Set<(v: boolean) => void>();
let scrolling = false;
let timer = 0;
let attached = false;

function set(v: boolean) {
  if (v === scrolling) return;
  scrolling = v;
  listeners.forEach((l) => l(v));
}

function onScroll() {
  set(true);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => set(false), IDLE_MS);
}

export function useScrolling(): boolean {
  const [value, setValue] = useState(scrolling);
  useEffect(() => {
    listeners.add(setValue);
    if (!attached) {
      attached = true;
      // capture: menangkap scroll dari elemen mana pun (mis. <main> yang bisa digulir)
      window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    }
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
