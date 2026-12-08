/** Ukuran tata letak bersama untuk tampilan HP vs desktop. */

/** Lebar minimum (px) untuk tampilan desktop — sama dengan breakpoint `lg` Tailwind */
export const DESKTOP_MIN_WIDTH = 1024;
/** Ruang yang dipakai sidebar desktop di kiri (margin 16 + lebar 256 + jarak 16) — sama dengan `lg:pl-72` */
export const DESKTOP_SIDEBAR_SPACE = 288;

export const isDesktop = () => typeof window !== "undefined" && window.innerWidth >= DESKTOP_MIN_WIDTH;
