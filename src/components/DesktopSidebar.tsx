import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle, BookOpen, Home, HeartPulse, LogOut, MessageCircle, Mic, Moon, ShieldCheck, Sun, Wind,
} from "lucide-react";
import amartaLogo from "@/assets/amarta-logo.png";
import { ios } from "@/lib/motion";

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

/**
 * Navigasi khusus desktop (layar ≥ 1024 px): sidebar kaca di kiri, menggantikan
 * tab bar bawah & menu geser yang dipakai di HP.
 */
const DesktopSidebar = ({ isDark, onToggleTheme, onLogout }: { isDark: boolean; onToggleTheme: () => void; onLogout: () => void }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <aside className="hidden lg:flex fixed left-4 top-4 bottom-4 w-64 z-50 flex-col liquid-glass-thick rounded-[32px] p-4">
      <div className="relative z-10 flex items-center gap-3 px-2 pt-2 pb-6">
        <img src={amartaLogo} alt="" className="w-10 h-10 object-contain" />
        <div>
          <p className="font-bold text-lg tracking-tight text-foreground leading-none">AMARTA</p>
          <p className="text-[11px] text-muted-foreground mt-1">Teman setia kesehatan mentalmu</p>
        </div>
      </div>

      <nav aria-label="Navigasi utama" className="relative z-10 flex-1 overflow-y-auto scrollbar-hide space-y-6">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{g.title}</p>
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const active = pathname === item.path;
                return (
                  <motion.button
                    key={item.path}
                    whileTap={{ scale: 0.97 }}
                    transition={ios.snappy}
                    onClick={() => navigate(item.path)}
                    aria-current={active ? "page" : undefined}
                    className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                      active ? "text-white" : "text-foreground/80 hover:bg-foreground/5"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={ios.bouncy}
                        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[#076653] to-[#9DB51E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_6px_16px_-6px_rgba(7,102,83,0.5)]"
                      />
                    )}
                    <item.icon className="relative z-10 w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 2} />
                    <span className="relative z-10">{item.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="relative z-10 pt-3 mt-3 border-t border-foreground/5 space-y-1">
        <button onClick={onToggleTheme} className="w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-semibold text-foreground/80 hover:bg-foreground/5 transition-colors">
          <span className="flex items-center gap-3">
            {isDark ? <Moon className="w-[18px] h-[18px] text-blue-400" /> : <Sun className="w-[18px] h-[18px] text-yellow-500" />}
            {isDark ? "Mode gelap" : "Mode terang"}
          </span>
          <span className={`w-9 h-5 rounded-full relative transition-colors ${isDark ? "bg-[#076653]" : "bg-foreground/20"}`}>
            <motion.span animate={{ x: isDark ? 18 : 2 }} transition={ios.bouncy} className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm" />
          </span>
        </button>
        <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold text-red-500 hover:bg-red-500/10 transition-colors">
          <LogOut className="w-[18px] h-[18px]" /> Keluar
        </button>
      </div>
    </aside>
  );
};

export default DesktopSidebar;
