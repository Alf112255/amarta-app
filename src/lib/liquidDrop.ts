/**
 * Fisika "tetes air" untuk lensa navigasi (sidebar desktop & tab bar HP).
 *
 * Tepi depan & belakang lensa punya pegas sendiri: tepi depan kaku dan cepat, tepi belakang
 * lunak dan kenyal. Di antara keduanya ada tegangan permukaan + kekentalan. Hasilnya lensa
 * memanjang saat meluncur, gepeng saat mendarat, memantul, lalu diam. Ukuran silang mengikuti
 * volume tetap (memanjang -> menyempit, memendek -> menggembung).
 *
 * Keadaan disimpan per `key` di luar komponen, karena layout dipasang ulang di setiap halaman:
 * gerakan berlanjut mulus saat berpindah halaman.
 */
import { useLayoutEffect, useRef, useState } from "react";
import { useMotionValue } from "framer-motion";

type DropState = { ready: boolean; target: number; a: number; b: number; va: number; vb: number; raf: number; last: number };

const STATES = new Map<string, DropState>();
const getState = (key: string) => {
  let s = STATES.get(key);
  if (!s) {
    s = { ready: false, target: 0, a: 0, b: 0, va: 0, vb: 0, raf: 0, last: 0 };
    STATES.set(key, s);
  }
  return s;
};

export type DropPhysics = { lead: { k: number; c: number }; trail: { k: number; c: number }; tension: number; viscosity: number };

/** Tenang: sedikit memanjang saat meluncur, tanpa goyang/memantul saat berhenti. */
export const WATER: DropPhysics = { lead: { k: 520, c: 42 }, trail: { k: 340, c: 30 }, tension: 220, viscosity: 22 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Satu langkah integrasi (dipisah agar bisa diuji). `a` = tepi awal, `b` = tepi akhir. */
export function stepDrop(s: Pick<DropState, "target" | "a" | "b" | "va" | "vb">, dt: number, p: DropPhysics = WATER) {
  const dir = Math.sign(s.target - (s.a + s.b) / 2);
  const pa = dir < 0 ? p.lead : p.trail;
  const pb = dir < 0 ? p.trail : p.lead;
  const pull = p.tension * (s.b - s.a) + p.viscosity * (s.vb - s.va);
  s.va += (pa.k * (s.target - s.a) - pa.c * s.va + pull) * dt;
  s.vb += (pb.k * (s.target - s.b) - pb.c * s.vb - pull) * dt;
  s.a += s.va * dt;
  s.b += s.vb * dt;
  return Math.abs(s.target - s.a) < 0.3 && Math.abs(s.target - s.b) < 0.3 && Math.abs(s.va) < 4 && Math.abs(s.vb) < 4;
}

/** Skala sumbu gerak & sumbu silang untuk panjang lensa `size` + regangan `b - a`. */
export function dropScale(a: number, b: number, size: number, maxCross = 1.1) {
  const main = Math.max(0.94, Math.min(1.4, (b - a + size) / size));
  return { main, cross: clamp(1 / Math.sqrt(main), 0.9, Math.min(maxCross, 1.04)), offset: Math.min(0, b - a) / 2 };
}

/**
 * @param key   nama lensa (keadaan dibagi antar-pemasangan ulang komponen)
 * @param size  panjang lensa di sumbu gerak (px), atau fungsi yang mengembalikannya
 * Kembalikan motion value `pos` (posisi tepi awal), `main` & `cross` (skala), serta kontrol gerak.
 * Pasang `transformOrigin` di tepi awal (top / left) pada elemen lensa.
 */
export function useLiquidDrop(key: string, size: number | (() => number), opts: { maxCross?: number; physics?: DropPhysics } = {}) {
  const pos = useMotionValue(0);
  const main = useMotionValue(1);
  const cross = useMotionValue(1);
  const [moving, setMoving] = useState(false);
  const st = getState(key);
  const hold = useRef(false);
  const cfg = useRef({ size, opts });
  cfg.current = { size, opts };

  const render = () => {
    const { size: sz, opts: o } = cfg.current;
    const len = typeof sz === "function" ? sz() : sz;
    const sc = dropScale(st.a, st.b, len || 1, o.maxCross);
    pos.set(st.a + sc.offset);
    main.set(sc.main);
    cross.set(sc.cross);
  };

  const frame = (now: number) => {
    const dt = Math.min(0.032, (now - (st.last || now)) / 1000) || 1 / 60;
    st.last = now;
    const settled = stepDrop(st, dt, cfg.current.opts.physics);
    render();
    if (settled && !hold.current) {
      st.a = st.b = st.target;
      st.va = st.vb = 0;
      render();
      st.raf = 0;
      setMoving(false);
      return;
    }
    st.raf = requestAnimationFrame(frame);
  };

  const run = () => {
    setMoving(true);
    if (!st.raf) {
      st.last = 0;
      st.raf = requestAnimationFrame(frame);
    }
  };

  // Hentikan sebelum lensa di halaman baru melanjutkan gerakan (layout effect = urutan benar)
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    },
    [st],
  );

  return {
    pos,
    main,
    cross,
    moving,
    /** sudah pernah diposisikan (mis. di halaman sebelumnya) */
    get ready() {
      return st.ready;
    },
    get target() {
      return st.target;
    },
    /** tempatkan langsung tanpa animasi */
    jump(to: number) {
      cancelAnimationFrame(st.raf);
      Object.assign(st, { ready: true, target: to, a: to, b: to, va: 0, vb: 0, raf: 0 });
      render();
      setMoving(false);
    },
    /** meluncur ke posisi baru (juga dipakai untuk mengikuti jari/kursor) */
    glide(to: number) {
      st.ready = true;
      st.target = to;
      run();
    },
    /** lanjutkan gerakan yang tertinggal dari pemasangan sebelumnya */
    resume(to: number) {
      render();
      if (Math.abs(st.a - to) > 0.5 || Math.abs(st.b - to) > 0.5 || st.va || st.vb || st.target !== to) {
        st.target = to;
        run();
      }
    },
    /** tahan simulasi tetap hidup selama jari/kursor menyeret */
    setHold(v: boolean) {
      hold.current = v;
    },
  };
}
