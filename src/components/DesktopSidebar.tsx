import { useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle, BookOpen, Home, HeartPulse, LogOut, MessageCircle, Mic, Moon, ShieldCheck, Sun, Wind,
} from "lucide-react";
import amartaLogo from "@/assets/amarta-logo.png";
import { ios } from "@/lib/motion";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import LiquidSwitch from "@/components/LiquidSwitch";
import InstallAppButton from "@/components/InstallAppButton";

type Item = { label: string; icon: LucideIcon; path: string };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Utama",
    items: [
      { label: "Beranda", icon: Home, path: "/dashboard" },
      { label: "Chat AMARTA", icon: MessageCircle, path: "/chat" },
      { label: "Analisis Suara", icon: Mic, path: "/voice" },
      { label: "Konsultasi", icon: HeartPulse, path: "/consultation" },
    ],
  },
  {
    title: "Kesehatanmu",
    items: [
      { label: "Dasbor Ketahanan", icon: ShieldCheck, path: "/resilience" },
      { label: "Jurnal & Mood", icon: BookOpen, path: "/mood" },
      { label: "Latihan Fokus", icon: Wind, path: "/medical-focus" },
      { label: "Peringatan Dini", icon: AlertTriangle, path: "/alerts" },
    ],
  },
];

const ALL = GROUPS.flatMap((g) => g.items);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Sidebar dipasang ulang di setiap halaman, jadi keadaan fisika lensa disimpan di luar
// komponen agar gerakannya berlanjut mulus saat berpindah halaman.
const SIM = { ready: false, target: 0, top: 0, bot: 0, vt: 0, vb: 0, raf: 0, last: 0 };

/**
 * Daftar menu dengan satu lensa Liquid Glass: saat berpindah menu (diklik atau digeser dengan
 * mouse) lensa berubah jadi kaca bening yang membiaskan teks di bawahnya, memanjang mengikuti
 * kecepatan, lalu menempel dengan pegas dan kembali berwarna.
 */
const SidebarNav = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const activeIndex = ALL.findIndex((i) => i.path === pathname);

  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const positions = useRef<number[]>([]);
  const pointer = useRef<{ id: number; startY: number; moved: boolean; downIndex: number } | null>(null);
  const lensGlass = useLiquidRefraction(lensRef, { radius: 16, bezel: 14, scale: 30, blur: 0.6 });

  const [box, setBox] = useState({ left: 0, width: 0, height: 0 });
  const [moving, setMoving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  // ---- Fisika "tetes air": tepi depan & belakang lensa punya pegas sendiri.
  // Tepi depan melesat duluan, tepi belakang menyusul lebih lambat & lebih kenyal,
  // sehingga lensa memanjang saat bergerak lalu memantul-mantul (wobble) saat berhenti.
  // Lebarnya mengikuti volume tetap: memanjang -> menyempit, memendek -> menggembung.
  const y = useMotionValue(0); // posisi atas lensa
  const scaleY = useMotionValue(1);
  const scaleX = useMotionValue(1);
  const sim = useRef(SIM);
  const heightRef = useRef(0);

  const render = () => {
    const st = sim.current;
    const h = heightRef.current || 1;
    const sy = Math.max(0.78, (st.bot - st.top + h) / h);
    // saat memendek, pusatkan agar lensa "gepeng" di tempat, bukan menyusut ke atas
    y.set(st.top + Math.min(0, st.bot - st.top) / 2);
    scaleY.set(sy);
    scaleX.set(clamp(1 / Math.sqrt(sy), 0.82, 1.1));
  };

  const step = (now: number) => {
    const st = sim.current;
    const dt = Math.min(0.032, (now - (st.last || now)) / 1000) || 1 / 60;
    st.last = now;
    const dir = Math.sign(st.target - (st.top + st.bot) / 2);
    // tepi depan: kaku & cepat; tepi belakang: lunak & kenyal
    const lead = { k: 700, c: 34 };
    const trail = { k: 280, c: 14 };
    const topP = dir < 0 ? lead : trail;
    const botP = dir < 0 ? trail : lead;
    // tegangan permukaan + kekentalan: menahan kedua tepi agar tidak terlalu molor
    const tension = 120 * (st.bot - st.top) + 10 * (st.vb - st.vt);
    st.vt += (topP.k * (st.target - st.top) - topP.c * st.vt + tension) * dt;
    st.vb += (botP.k * (st.target - st.bot) - botP.c * st.vb - tension) * dt;
    st.top += st.vt * dt;
    st.bot += st.vb * dt;
    render();
    const settled =
      Math.abs(st.target - st.top) < 0.3 && Math.abs(st.target - st.bot) < 0.3 && Math.abs(st.vt) < 4 && Math.abs(st.vb) < 4;
    if (settled && !pointer.current?.moved) {
      st.top = st.bot = st.target;
      st.vt = st.vb = 0;
      render();
      st.raf = 0;
      setMoving(false);
      return;
    }
    st.raf = requestAnimationFrame(step);
  };

  const run = () => {
    const st = sim.current;
    if (!st.raf) {
      st.last = 0;
      st.raf = requestAnimationFrame(step);
    }
  };

  const jumpTo = (to: number) => {
    const st = sim.current;
    cancelAnimationFrame(st.raf);
    Object.assign(st, { ready: true, target: to, top: to, bot: to, vt: 0, vb: 0, raf: 0 });
    render();
  };

  // useLayoutEffect: dibersihkan sebelum sidebar halaman baru melanjutkan gerakan
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(SIM.raf);
      SIM.raf = 0;
    },
    [],
  );

  const measure = () => {
    const nav = navRef.current;
    if (!nav) return;
    const top = nav.getBoundingClientRect().top - nav.scrollTop;
    const left = nav.getBoundingClientRect().left;
    positions.current = itemRefs.current.map((el) => (el ? el.getBoundingClientRect().top - top : 0));
    const first = itemRefs.current[0];
    if (first) {
      const r = first.getBoundingClientRect();
      heightRef.current = first.offsetHeight;
      setBox({ left: r.left - left, width: first.offsetWidth, height: first.offsetHeight });
    }
  };

  const glide = (to: number) => {
    setMoving(true);
    sim.current.target = to;
    run();
  };

  useLayoutEffect(() => {
    const first = positions.current.length === 0;
    measure();
    if (activeIndex < 0) return;
    setHoverIndex(activeIndex);
    const target = positions.current[activeIndex];
    if (first && !SIM.ready) jumpTo(target);
    else if (first) {
      // lanjutkan gerakan dari halaman sebelumnya
      render();
      if (Math.abs(SIM.target - target) > 1 || SIM.vt || SIM.vb || SIM.top !== target) glide(target);
    } else if (!pointer.current && Math.abs(sim.current.target - target) > 1) glide(target);
    const onResize = () => {
      measure();
      jumpTo(positions.current[activeIndex] ?? 0);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const pointerToY = (clientY: number) => {
    const nav = navRef.current;
    if (!nav) return 0;
    const raw = clientY - nav.getBoundingClientRect().top + nav.scrollTop - box.height / 2;
    const p = positions.current;
    const min = p[0] ?? 0;
    const max = p[p.length - 1] ?? 0;
    if (raw < min) return min - (min - raw) * 0.25;
    if (raw > max) return max + (raw - max) * 0.25;
    return raw;
  };

  const nearestIndex = (pos: number) => {
    let best = 0;
    positions.current.forEach((p, i) => {
      if (Math.abs(p - pos) < Math.abs(positions.current[best] - pos)) best = i;
    });
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const target = clamp(pointerToY(e.clientY), positions.current[0] ?? 0, positions.current[positions.current.length - 1] ?? 0);
    pointer.current = { id: e.pointerId, startY: e.clientY, moved: false, downIndex: nearestIndex(target) };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved) {
      if (Math.abs(e.clientY - p.startY) < 5) return;
      p.moved = true;
      navRef.current?.setPointerCapture(e.pointerId);
      setDragging(true);
      setMoving(true);
    }
    const pos = pointerToY(e.clientY);
    // Tepi lensa mengejar kursor dengan pegasnya masing-masing -> lensa molor seperti air
    sim.current.target = pos;
    run();
    setHoverIndex(nearestIndex(pos));
  };

  const release = (e: React.PointerEvent, cancelled = false) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setDragging(false);
    const idx = cancelled ? Math.max(activeIndex, 0) : p.moved ? nearestIndex(sim.current.target) : p.downIndex;
    setHoverIndex(idx);
    glide(positions.current[idx]);
    if (!cancelled && idx !== activeIndex) navigate(ALL[idx].path);
  };

  const glassy = moving || dragging;
  const shownIndex = dragging ? hoverIndex : activeIndex;

  let n = -1;
  return (
    <nav
      ref={navRef}
      aria-label="Navigasi utama"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e)}
      onPointerCancel={(e) => release(e, true)}
      className="relative z-10 flex-1 overflow-y-auto scrollbar-hide select-none"
    >
      {box.width > 0 && (activeIndex >= 0 || dragging) && (
        <motion.div
          aria-hidden
          className="absolute top-0 pointer-events-none"
          // Saat bergerak, lensa naik di atas teks sehingga teks di bawahnya ikut terbiaskan
          style={{ y, left: box.left, width: box.width, height: box.height, scaleY, scaleX, originY: 0, zIndex: 0 }}
        >
          <motion.div className="absolute inset-0 rounded-2xl" animate={{ scale: dragging ? 1.06 : 1 }} transition={ios.bouncy}>
            {/* Warna aktif berkilau seperti kaca hijau */}
            <motion.div
              className="absolute inset-0 rounded-2xl overflow-hidden bg-gradient-to-r from-[#076653] to-[#9DB51E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),inset_0_-1px_2px_rgba(0,0,0,0.12),0_8px_20px_-8px_rgba(7,102,83,0.6)]"
              animate={{ opacity: glassy ? 0 : 1 }}
              transition={ios.snappy}
            >
              <span className="absolute inset-x-2 top-0 h-1/2 rounded-b-[40%] bg-gradient-to-b from-white/35 to-transparent" />
            </motion.div>
            {/* Lensa kaca bening saat berpindah */}
            <motion.div
              ref={lensRef}
              className={`liquid-glass absolute inset-0 rounded-2xl [--lg-shadow:0_10px_26px_-8px_rgba(7,102,83,0.45),0_0_0_1px_rgba(7,102,83,0.14)] ${
                lensGlass.backdropFilter
                  ? "[--lg-bg:rgba(255,255,255,0.06)] [--lg-bg-2:rgba(255,255,255,0.02)]"
                  : "[--lg-bg:rgba(255,255,255,0.6)] [--lg-bg-2:rgba(255,255,255,0.25)] dark:[--lg-bg:rgba(255,255,255,0.2)] dark:[--lg-bg-2:rgba(255,255,255,0.06)]"
              }`}
              style={lensGlass}
              animate={{ opacity: glassy ? 1 : 0 }}
              transition={ios.snappy}
            />
          </motion.div>
        </motion.div>
      )}

      <div className="space-y-6">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{g.title}</p>
          <div className="space-y-0.5">
            {g.items.map((item) => {
              const i = ++n;
              const onColor = i === shownIndex && !glassy;
              return (
                <motion.button
                  key={item.path}
                  ref={(el) => (itemRefs.current[i] = el)}
                  whileTap={{ scale: 0.97 }}
                  transition={ios.snappy}
                  // Klik mouse ditangani gestur di <nav>; ini untuk keyboard & layar sentuh
                  onClick={(e) => {
                    const touch = (e.nativeEvent as PointerEvent).pointerType === "touch";
                    if (i !== activeIndex && (e.detail === 0 || touch)) navigate(item.path);
                  }}
                  aria-current={i === activeIndex ? "page" : undefined}
                  className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-colors duration-200 ${
                    onColor ? "text-white" : i === shownIndex ? "text-[#076653] dark:text-[#B9D36A]" : "text-foreground/80 hover:bg-foreground/5"
                  }`}
                >
                  <item.icon className="relative z-10 w-[18px] h-[18px]" strokeWidth={i === shownIndex ? 2.4 : 2} />
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      ))}
      </div>
    </nav>
  );
};

/**
 * Navigasi khusus desktop (layar ≥ 1024 px): sidebar kaca di kiri, menggantikan
 * tab bar bawah & menu geser yang dipakai di HP.
 */
const DesktopSidebar = ({ isDark, onToggleTheme, onLogout }: { isDark: boolean; onToggleTheme: () => void; onLogout: () => void }) => {
  return (
    <aside className="hidden lg:flex fixed left-4 top-4 bottom-4 w-64 z-50 flex-col liquid-glass-thick rounded-[32px] p-4">
      <div className="relative z-10 flex items-center gap-3 px-2 pt-2 pb-6">
        <img src={amartaLogo} alt="" className="w-10 h-10 object-contain" />
        <div>
          <p className="font-bold text-lg tracking-tight text-foreground leading-none">AMARTA</p>
          <p className="text-[11px] text-muted-foreground mt-1">Teman setia kesehatan mentalmu</p>
        </div>
      </div>

      <SidebarNav />

      <div className="relative z-10 pt-3 mt-3 border-t border-foreground/5 space-y-1">
        <InstallAppButton compact />
        <div className="w-full flex items-center justify-between pl-3 pr-1.5 py-1.5 rounded-2xl text-sm font-semibold text-foreground/80">
          <span className="flex items-center gap-3">
            {isDark ? <Moon className="w-[18px] h-[18px] text-blue-400" /> : <Sun className="w-[18px] h-[18px] text-yellow-500" />}
            {isDark ? "Mode gelap" : "Mode terang"}
          </span>
          <LiquidSwitch checked={isDark} onChange={onToggleTheme} label="Mode gelap" />
        </div>
        <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold text-red-500 hover:bg-red-500/10 transition-colors">
          <LogOut className="w-[18px] h-[18px]" /> Keluar
        </button>
      </div>
    </aside>
  );
};

export default DesktopSidebar;
