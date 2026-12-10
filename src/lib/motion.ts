import type { Transition } from "framer-motion";

/**
 * Preset pegas (spring) bergaya iOS / SwiftUI.
 * Nilainya meniru `.smooth`, `.snappy`, dan `.bouncy` di SwiftUI sehingga
 * semua animasi terasa konsisten, halus, dan "hidup" seperti di iPhone.
 */
export const ios = {
  /** Default: halus tanpa memantul berlebihan (SwiftUI .smooth) */
  smooth: { type: "spring", visualDuration: 0.45, bounce: 0.08 } as Transition,
  /** Responsif untuk tombol, tab, & toggle (SwiftUI .snappy) */
  snappy: { type: "spring", visualDuration: 0.3, bounce: 0.15 } as Transition,
  /** Sedikit memantul untuk elemen yang "dilempar" (SwiftUI .bouncy) */
  bouncy: { type: "spring", visualDuration: 0.45, bounce: 0.14 } as Transition,
  /** Sheet / panel yang muncul dari bawah atau samping */
  sheet: { type: "spring", visualDuration: 0.5, bounce: 0.12 } as Transition,
  /** Kurva easing khas iOS untuk fade biasa */
  ease: { duration: 0.35, ease: [0.32, 0.72, 0, 1] } as Transition,
};

/** Efek tekan khas iOS: elemen sedikit mengecil saat disentuh */
export const pressable = {
  whileTap: { scale: 0.92 },
  transition: ios.snappy,
};
