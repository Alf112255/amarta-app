import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { Home, MessageCircle, Mic, HeartPulse, Menu, X, ShieldCheck, LogOut, Sun, Moon, Maximize2, Minimize2, User, Send, MoreHorizontal, CheckCircle2, Calendar, AlertCircle, Paperclip, Sparkles, Trash2, UserRound } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import FloatingHeartButton, { HEART_SIZE, type HeartPosition } from "@/components/FloatingHeartButton";
import { ios } from "@/lib/motion";
import AmbientBackground from "@/components/AmbientBackground";
import LiquidTabBar from "@/components/LiquidTabBar";
import DesktopSidebar from "@/components/DesktopSidebar";
import { useAlert } from "@/components/AlertPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import ThemeToggle from "@/components/ThemeToggle";
import { DESKTOP_SIDEBAR_SPACE, isDesktop } from "@/lib/layout";

const PANEL_W = 360;
const PANEL_H = 540;
const EDGE = 16;
const NAV_SPACE = 110;

/** Hitung posisi panel agar "tumbuh" dari tombol hati, di sisi yang sama dengan tombol */
const getPanelLayout = (pos: HeartPosition | null, expanded: boolean) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (expanded) {
    return { left: vw * 0.05, top: vh * 0.08, width: vw * 0.9, height: vh * 0.8, origin: "50% 50%" };
  }
  const desktop = isDesktop();
  const leftEdge = desktop ? DESKTOP_SIDEBAR_SPACE : EDGE;
  const navSpace = desktop ? EDGE : NAV_SPACE;
  const width = Math.min(PANEL_W, vw - leftEdge - EDGE);
  const height = Math.min(PANEL_H, vh - navSpace - EDGE * 2);
  const side = pos?.side ?? "right";
  const btnY = pos?.y ?? vh - navSpace - HEART_SIZE;
  const lowerHalf = btnY + HEART_SIZE / 2 > vh / 2;
  const rawTop = lowerHalf ? btnY + HEART_SIZE - height : btnY;
  const top = Math.min(Math.max(rawTop, EDGE), vh - navSpace - height);
  const left = side === "left" ? leftEdge : vw - width - EDGE;
  return { left, top, width, height, origin: `${side} ${lowerHalf ? "bottom" : "top"}` };
};

const ConsultationWidget = () => {
  const { confirm: confirmDialog, notify } = useAlert();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<"booking" | "chat">("booking");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSuccessConfirm, setIsSuccessConfirm] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  
  const [bookingData, setBookingData] = useState<any>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);

  // State untuk Fitur Chat
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, sender: "doctor", text: "Halo Alifi, dr. Sarah di sini. Ada yang bisa saya bantu terkait hasil evaluasi ketahananmu?", time: "Baru saja" }
  ]);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const [heartPos, setHeartPos] = useState<HeartPosition | null>(null);
  const [, forceRerender] = useState(0);

  useEffect(() => {
    const onResize = () => forceRerender((n) => n + 1);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const panel = getPanelLayout(heartPos, isExpanded);
  // posisi & ukuran tombol hati: titik awal/akhir morph panel
  const heartRect = heartPos
    ? { left: heartPos.x, top: heartPos.y, size: HEART_SIZE }
    : { left: window.innerWidth - HEART_SIZE - 16, top: window.innerHeight - HEART_SIZE - 140, size: HEART_SIZE };

  const loadBookingData = () => {
    const saved = localStorage.getItem("booking_details");
    const isBooked = localStorage.getItem("sarah_booked") === "true";
    const confirmedStatus = localStorage.getItem("sarah_confirmed") === "true";
    
    setBookingData(saved ? JSON.parse(saved) : null);
    setIsConfirmed(confirmedStatus);

    if (isBooked && !confirmedStatus) {
      setIsOpen(true);
      setActiveTab("booking");
    }
  };

  useEffect(() => {
    loadBookingData();
    const handleRemote = (e: any) => {
      setIsOpen(true);
      if (e.detail?.tab) setActiveTab(e.detail.tab);
      loadBookingData();
    };
    window.addEventListener("open-consultation", handleRemote);
    window.addEventListener("booking_status_changed", loadBookingData);
    return () => {
      window.removeEventListener("open-consultation", handleRemote);
      window.removeEventListener("booking_status_changed", loadBookingData);
    };
  }, []);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({ top: chatContainerRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isTyping, activeTab]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    
    const newMsg = { 
      id: Date.now(), 
      sender: "user", 
      text: inputValue, 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
    };
    
    setMessages(prev => [...prev, newMsg]);
    setInputValue("");
    setIsTyping(true);
    
    setTimeout(() => {
      const doctorReply = { 
        id: Date.now() + 1, 
        sender: "doctor", 
        text: "Terima kasih informasinya. Saya sedang meninjau data terbaru kamu.", 
        time: "Sekarang" 
      };
      setMessages(prev => [...prev, doctorReply]);
      setIsTyping(false);
    }, 2000);
  };

  const handleConfirmSession = () => {
    setIsConfirming(true);
    setTimeout(() => {
      setIsConfirming(false);
      setIsSuccessConfirm(true); 
      setTimeout(() => {
        setIsSuccessConfirm(false);
        localStorage.setItem("sarah_confirmed", "true");
        setIsConfirmed(true);
        setActiveTab("chat"); 
      }, 1500);
    }, 1000);
  };

  const finalCancel = () => {
    setShowCancelPrompt(false);
    setIsCancelling(true); 
    localStorage.removeItem("sarah_booked");
    localStorage.removeItem("booking_details");
    localStorage.setItem("sarah_confirmed", "false");
    
    setTimeout(() => {
      setIsCancelling(false);
      setIsOpen(false); 
      setBookingData(null);
      setIsConfirmed(false);
      window.dispatchEvent(new Event("booking_status_changed"));
    }, 2000); 
  };

  const handleClearHistory = async () => {
    const ok = await confirmDialog({
      title: "Hapus riwayat sesi?",
      message: "Catatan sesi konsultasimu dengan dr. Sarah Chen akan dihapus dari perangkat ini.",
      tone: "danger",
      icon: "trash",
      confirmText: "Hapus",
    });
    if (!ok) return;
    notify({ title: "Riwayat sesi dihapus" });
    localStorage.removeItem("sarah_booked");
    localStorage.removeItem("booking_details");
    localStorage.setItem("sarah_confirmed", "false");
    setBookingData(null);
    setIsConfirmed(false);
    window.dispatchEvent(new Event("booking_status_changed"));
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999]" style={{ viewTransitionName: "fab-layer" } as React.CSSProperties}>
      <FloatingHeartButton hidden={isOpen} onTap={() => setIsOpen(true)} onPositionChange={setHeartPos} />

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Konsultasi AMARTA"
            // Morph: panel tumbuh dari bentuk tombol hati (posisi, ukuran & sudut yang sama) lalu kembali ke sana
            initial={{ opacity: 0.6, left: heartRect.left, top: heartRect.top, width: heartRect.size, height: heartRect.size, borderRadius: 22 }}
            animate={{ opacity: 1, left: panel.left, top: panel.top, width: panel.width, height: panel.height, borderRadius: 35 }}
            exit={{ opacity: 0, left: heartRect.left, top: heartRect.top, width: heartRect.size, height: heartRect.size, borderRadius: 22, transition: { ...ios.sheet, opacity: { duration: 0.22, delay: 0.18 } } }}
            transition={{ ...ios.sheet, opacity: { duration: 0.18 } }}
            className="morph-panel pointer-events-auto absolute liquid-glass-thick overflow-hidden flex flex-col transform-gpu will-change-transform"
          >
                <motion.div className="flex flex-col flex-1 min-h-0" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
            <AnimatePresence>
              {isCancelling && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[100] bg-white/95 dark:bg-[#1C1C1E] flex flex-col items-center justify-center text-center p-6">
                  <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
                  <h4 className="text-sm font-bold text-foreground italic">Pembatalan Berhasil</h4>
                  <p className="text-[10px] text-muted-foreground mt-2 uppercase tracking-widest">Riwayat pendaftaran telah dihapus</p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="p-4 sm:p-5 border-b border-black/5 dark:border-white/10 flex items-center justify-between shrink-0 z-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#076653] flex items-center justify-center text-white shadow-lg"><User className="w-5 h-5" /></div>
                <h3 className="text-sm font-bold italic font-sans text-foreground">Konsultasi AMARTA</h3>
              </div>
              <div className="flex gap-1">
                <motion.button whileTap={{ scale: 0.85 }} transition={ios.snappy} onClick={() => setIsExpanded(!isExpanded)} className="w-9 h-9 items-center justify-center liquid-glass rounded-full hidden sm:flex">
                  {isExpanded ? <Minimize2 className="w-4 h-4 text-foreground" /> : <Maximize2 className="w-4 h-4 text-foreground" />}
                </motion.button>
                <motion.button whileTap={{ scale: 0.85 }} transition={ios.snappy} aria-label="Tutup" onClick={() => setIsOpen(false)} className="w-9 h-9 flex items-center justify-center bg-red-500/10 text-red-500 hover:bg-red-500/20 rounded-full transition-colors"><X className="w-4 h-4" /></motion.button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col relative">
              <AnimatePresence mode="wait">
                {activeTab === "booking" ? (
                  <motion.div key="booking" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={ios.smooth} className="p-4 sm:p-6 overflow-y-auto h-full">
                    {bookingData ? (
                      <div className="relative p-5 bg-white/50 dark:bg-black/30 rounded-[28px] border border-white/40 space-y-4 shadow-sm overflow-hidden text-foreground">
                        <AnimatePresence>
                          {showCancelPrompt && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[60] bg-white/95 dark:bg-[#1C1C1E] flex flex-col items-center justify-center text-center p-6 rounded-[28px] backdrop-blur-md">
                              <AlertCircle className="w-10 h-10 text-red-500 mb-4" />
                              <h4 className="text-xs font-bold mb-4 text-foreground text-center">Batalkan sesi ini?</h4>
                              <div className="flex gap-2 w-full px-2"><button onClick={() => setShowCancelPrompt(false)} className="flex-1 py-3 rounded-2xl text-[10px] font-bold bg-black/5 text-foreground">KEMBALI</button><button onClick={finalCancel} className="flex-1 py-3 rounded-2xl text-[10px] font-bold bg-red-500 text-white">YA, BATALKAN</button></div>
                            </motion.div>
                          )}
                          {isSuccessConfirm && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[60] bg-white/95 dark:bg-[#1C1C1E] flex flex-col items-center justify-center text-center p-6 rounded-[28px]">
                              <CheckCircle2 className="w-12 h-12 text-[#076653] mb-3" />
                              <h4 className="text-xs font-bold text-foreground">Konfirmasi Berhasil!</h4>
                              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-widest">Membuka Live Chat...</p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                        
                        <div className="flex items-center gap-3">
                          <img src="https://i.pravatar.cc/100?u=sarah" className="w-10 h-10 rounded-2xl border border-white/40 shadow-sm" alt="Doctor" />
                          <div className="min-w-0"><h4 className="text-xs font-bold italic truncate text-foreground">dr. Sarah Chen</h4><p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Psikolog Klinis</p></div>
                        </div>

                        {isConfirmed ? (
                          <div className="flex gap-2 pt-1">
                            <div className="flex-1 py-3 bg-green-500/10 border border-green-500/20 text-[#076653] rounded-[14px] text-center flex items-center justify-center gap-2 font-bold text-[10px] uppercase tracking-widest"><CheckCircle2 className="w-3.5 h-3.5" /> Sesi Selesai</div>
                            <button onClick={handleClearHistory} className="w-12 flex items-center justify-center bg-red-500/10 text-red-500 border border-red-500/20 rounded-[14px] hover:bg-red-500/20 transition-all"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        ) : (
                          <div className="flex gap-2 pt-1">
                            <button onClick={() => setShowCancelPrompt(true)} className="flex-1 py-3 rounded-[14px] text-[10px] font-bold border border-red-500/20 text-red-500 hover:bg-red-500/10 uppercase tracking-widest">BATALKAN</button>
                            <button onClick={handleConfirmSession} className="flex-1 py-3 bg-[#076653] text-white rounded-[14px] text-[10px] font-bold shadow-md shadow-[#076653]/20 uppercase tracking-widest">KONFIRMASI</button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center opacity-40 py-20 text-foreground"><Calendar className="w-12 h-12 mb-2" /><p className="text-[10px] font-bold uppercase tracking-[0.2em]">Tidak Ada Jadwal</p></div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="chat" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={ios.smooth} className="flex-1 flex flex-col h-full overflow-hidden">
                    {!isConfirmed ? (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                        <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center border border-orange-500/20"><AlertCircle className="w-8 h-8 text-orange-500" /></div>
                        <div><h4 className="text-sm font-bold text-foreground">Live Chat Terkunci</h4><p className="text-[10px] text-muted-foreground leading-relaxed mt-1 text-center">Harap konfirmasi jadwal konsultasi pada tab Booking untuk memulai obrolan.</p></div>
                        <button onClick={() => setActiveTab("booking")} className="px-6 py-2.5 bg-[#076653] text-white rounded-full text-[10px] font-bold tracking-widest uppercase shadow-lg shadow-[#076653]/20 transition-transform active:scale-95">Buka Tab Booking</button>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
                        {/* Area Pesan */}
                        <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-hide pb-24">
                          {messages.map((msg) => (
                            <motion.div key={msg.id} initial={{ scale: 0.85, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={ios.bouncy} style={{ transformOrigin: msg.sender === "user" ? "right bottom" : "left bottom" }} className={`flex flex-col w-full ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                              <div className={`max-w-[85%] p-3 rounded-[20px] shadow-sm ${msg.sender === "user" ? "bg-[#076653] text-white rounded-br-none" : "bg-white dark:bg-white/10 border border-white/40 rounded-bl-none text-foreground"}`}>
                                <p className="leading-relaxed italic text-[11px] font-medium">{msg.text}</p>
                              </div>
                              <p className="text-[7px] font-bold uppercase text-muted-foreground mt-1.5 px-1 tracking-widest">{msg.time}</p>
                            </motion.div>
                          ))}
                          {isTyping && (
                             <div className="flex items-center gap-1.5 bg-white/40 dark:bg-white/5 p-3 rounded-2xl w-fit"><MoreHorizontal className="w-4 h-4 text-[#076653] animate-pulse" /></div>
                          )}
                        </div>

                        {/* Input Chat Bar */}
                        <div className="p-3 absolute bottom-0 left-0 right-0">
                          <form onSubmit={handleSendMessage} className="liquid-glass flex items-center gap-2 p-1.5 rounded-[22px]">
                            <button type="button" className="p-2 text-muted-foreground hover:text-[#076653]"><Paperclip className="w-4 h-4" /></button>
                            <input 
                              type="text" 
                              value={inputValue} 
                              onChange={(e) => setInputValue(e.target.value)} 
                              placeholder="Tulis balasan..." 
                              className="flex-1 bg-transparent border-none px-1 text-[11px] focus:outline-none text-foreground placeholder:text-muted-foreground/60" 
                            />
                            <motion.button 
                              whileTap={{ scale: 0.8 }} 
                              type="submit" 
                              disabled={!inputValue.trim()} 
                              className="w-8 h-8 bg-[#076653] rounded-full flex items-center justify-center text-white shadow-md disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </motion.button>
                          </form>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="m-2 sm:m-3 p-1 flex gap-1 liquid-glass rounded-[20px] shrink-0">
              <button 
                onClick={() => setActiveTab("booking")} 
                className={`relative flex-1 py-2.5 rounded-[16px] text-[10px] font-bold transition-colors z-10 uppercase tracking-widest ${activeTab === "booking" ? "text-white" : "text-foreground hover:bg-black/5"}`}
              >
                {activeTab === "booking" && (
                  <motion.div layoutId="widget-tab-pill" className="absolute inset-0 bg-[#076653] rounded-[16px] z-[-1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_4px_12px_-2px_rgba(7,102,83,0.45)]" transition={ios.bouncy} />
                )}
                Booking
              </button>
              <button 
                onClick={() => setActiveTab("chat")} 
                className={`relative flex-1 py-2.5 rounded-[16px] text-[10px] font-bold transition-colors z-10 uppercase tracking-widest ${activeTab === "chat" ? "text-white" : "text-foreground hover:bg-black/5"}`}
              >
                {activeTab === "chat" && (
                  <motion.div layoutId="widget-tab-pill" className="absolute inset-0 bg-[#076653] rounded-[16px] z-[-1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_4px_12px_-2px_rgba(7,102,83,0.45)]" transition={ios.bouncy} />
                )}
                Live Chat
              </button>
            </div>
                          </motion.div>
</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/** Tombol menu bulat berbahan Liquid Glass (dengan pembiasan di Chromium)  */
const GlassMenuButton = ({ onClick, hidden }: { onClick: (rect: DOMRect) => void; hidden: boolean }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const glass = useLiquidRefraction(ref, { radius: 30, bezel: 18, scale: 42, blur: 0, lightIntensity: 1, dispersion: 0.2, magnify: 0.06, rainbow: 0.16 });
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.85 }}
      transition={ios.bouncy}
      aria-label="Menu"
      // tombol ini "mekar" menjadi panel menu (lihat AppLayout) — disembunyikan selama panel terbuka
      onClick={(e) => onClick(e.currentTarget.getBoundingClientRect())}
      style={{ ...glass, opacity: hidden ? 0 : 1 }}
      className="liquid-glass tabbar-glass w-[60px] h-[60px] shrink-0 rounded-full flex items-center justify-center pointer-events-auto"
    >
      <Menu className="w-6 h-6 text-foreground relative z-10 glass-halo-icon" />
    </motion.button>
  );
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const navigate = useNavigate();
  const { confirm: confirmDialog, alert: alertDialog } = useAlert();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // titik awal/akhir morph panel menu = tombol ☰; tombol tetap tersembunyi sampai panel kembali ke bentuknya
  const [menuRect, setMenuRect] = useState({ left: 0, top: 0, size: 60 });
  const [menuMorphing, setMenuMorphing] = useState(false);
  const drawerW = typeof window === "undefined" ? 320 : window.innerWidth >= 640 ? 320 : Math.round(window.innerWidth * 0.75);
  const drawer = typeof window === "undefined"
    ? { left: 0, top: 12, width: drawerW, height: 600 }
    : { left: window.innerWidth - 12 - drawerW, top: 12, width: drawerW, height: window.innerHeight - 24 };
  // Tema dari ThemeContext: tersimpan di HP sehingga tetap sama saat aplikasi dibuka lagi
  const { isDark, toggleTheme } = useTheme();

  const handleLogout = async () => {
    const ok = await confirmDialog({
      title: "Keluar dari AMARTA?",
      message: "Riwayatmu tetap tersimpan. Masuk lagi dengan Google kapan saja untuk melanjutkan.",
      tone: "danger",
      icon: "logout",
      confirmText: "Keluar",
    });
    if (!ok) return;
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setIsSidebarOpen(false);
      navigate("/login", { replace: true });
    } else {
      alertDialog({ title: "Gagal keluar", message: "Periksa koneksi internetmu lalu coba lagi.", tone: "danger", icon: "error", confirmText: "Mengerti" });
    }
  };

  const navItems = [
    { id: "home", label: "Home", icon: Home, path: "/dashboard" },
    { id: "chat", label: "Chat", icon: MessageCircle, path: "/chat" },
    { id: "voice", label: "Suara", icon: Mic, path: "/voice" },
    { id: "consult", label: "Konsul", icon: HeartPulse, path: "/consultation" },
  ];

  return (
    <MotionConfig reducedMotion="user" transition={ios.smooth}>
    <div className="h-screen w-full text-foreground transition-colors duration-300 font-sans flex flex-col overflow-hidden relative isolate">
      <AmbientBackground />
      <DesktopSidebar isDark={isDark} onToggleTheme={toggleTheme} onLogout={handleLogout} />

      <main className="flex-1 w-full z-10 overflow-y-auto scroll-smooth flex flex-col pt-[env(safe-area-inset-top)] lg:pl-72">
        {/* animasi masuk halaman lewat CSS (GPU) agar navbar tetap mulus saat halaman baru dimuat */}
        <div key={location.pathname} className="page-enter flex-1 w-full pt-6 sm:pt-10 pb-32 lg:pb-12">
          {children}
        </div>
      </main>

      <ConsultationWidget />
      
      {/* Tab bar bawah: hanya HP & tablet (desktop memakai sidebar) */}
      <div className="lg:hidden fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-50 px-4 flex justify-center items-center gap-4 sm:gap-6 pointer-events-none transform-gpu" style={{ viewTransitionName: "tabbar" } as React.CSSProperties}>
        <LiquidTabBar items={navItems} />
        <GlassMenuButton
          hidden={isSidebarOpen || menuMorphing}
          onClick={(rect) => {
            setMenuRect({ left: rect.left, top: rect.top, size: rect.width });
            setMenuMorphing(true);
            setIsSidebarOpen(true);
          }}
        />
      </div>

      <AnimatePresence onExitComplete={() => setMenuMorphing(false)}>
        {isSidebarOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ios.ease} onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 bg-black/30 backdrop-blur-[6px] z-[10000]" />
            <motion.div
              // Morph: panel mekar dari tombol ☰ (posisi, ukuran & sudut yang sama) lalu kembali ke sana
              initial={{ left: menuRect.left, top: menuRect.top, width: menuRect.size, height: menuRect.size, borderRadius: 30 }}
              animate={{ left: drawer.left, top: drawer.top, width: drawer.width, height: drawer.height, borderRadius: 36 }}
              exit={{ left: menuRect.left, top: menuRect.top, width: menuRect.size, height: menuRect.size, borderRadius: 30, opacity: [1, 1, 0.6] }}
              transition={ios.sheet}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={{ left: 0.05, right: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.x > 80 || info.velocity.x > 500) setIsSidebarOpen(false);
              }}
              className="morph-panel liquid-glass-thick fixed overflow-hidden z-[10001] p-8 flex flex-col"
            >
                <motion.div className="flex flex-col flex-1 min-h-0" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <div className="flex justify-between items-center mb-12">
                <div className="flex items-center gap-2 text-foreground"><div className="w-8 h-8 bg-[#076653] rounded-xl flex items-center justify-center text-white italic font-bold">A</div><h2 className="font-bold text-lg italic tracking-tight">Menu AMARTA</h2></div>
                <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors text-foreground"><X className="w-6 h-6" /></button>
              </div>
              <div className="flex-1 space-y-4">
                <div className="liquid-glass w-full flex items-center justify-between pl-4 pr-3 py-3 rounded-[24px] text-foreground">
                  <div className="relative z-10 flex items-center gap-3">{isDark ? <Moon className="w-5 h-5 text-blue-400" /> : <Sun className="w-5 h-5 text-yellow-500" />}<span className="font-bold text-xs">{isDark ? "Mode gelap" : "Mode terang"}</span></div>
                  <span className="relative z-10 flex"><ThemeToggle checked={isDark} onChange={toggleTheme} label="Mode gelap" /></span>
                </div>
                <div className="pt-6 space-y-2">
                  <button onClick={() => { navigate("/profile"); setIsSidebarOpen(false); }} className="w-full flex items-center gap-4 p-4 hover:bg-gray-50 dark:hover:bg-white/5 rounded-[22px] transition-all group text-foreground"><UserRound className="w-5 h-5 text-[#076653] group-hover:scale-110 transition-transform" /><span className="font-bold text-xs">Profil</span></button>
                  <button onClick={() => { navigate("/resilience"); setIsSidebarOpen(false); }} className="w-full flex items-center gap-4 p-4 hover:bg-gray-50 dark:hover:bg-white/5 rounded-[22px] transition-all group text-foreground"><ShieldCheck className="w-5 h-5 text-[#076653] group-hover:scale-110 transition-transform" /><span className="font-bold text-xs">Resilience Score</span></button>
                  <button onClick={handleLogout} className="w-full flex items-center gap-4 p-4 text-red-500 hover:bg-red dark:hover:bg-red-500/10 rounded-[22px] transition-all group"><LogOut className="w-5 h-5 group-hover:translate-x-1 transition-transform" /><span className="font-bold text-xs">Sign Out</span></button>
                </div>
              </div>
                            </motion.div>
</motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
};

export default AppLayout;