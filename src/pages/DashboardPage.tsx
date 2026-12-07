import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion"; // Tambahkan AnimatePresence
import { Mic, MessageCircle, BarChart3, AlertTriangle, Heart, Sun, Moon } from "lucide-react"; // Tambahkan Moon
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { ios } from "@/lib/motion";
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

const DashboardPage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || "Friend";

  const completionValue = 75; 
  const chartData = [
    { name: 'Done', value: completionValue },
    { name: 'Remaining', value: 100 - completionValue },
  ];

  const moods = [
    { emoji: "😊", label: "Senang" },
    { emoji: "😐", label: "Biasa" },
    { emoji: "😔", label: "Sedih" },
    { emoji: "😰", label: "Cemas" },
    { emoji: "😡", label: "Marah" },
  ];

  const cards = [
    {
      title: t("dashboard.voice"),
      desc: t("dashboard.voice.desc"),
      icon: Mic,
      path: "/voice",
      gradient: "bg-gradient-to-br from-green-500 to-green-700",
    },
    {
      title: t("dashboard.chat"),
      desc: t("dashboard.chat.desc"),
      icon: MessageCircle,
      path: "/chat",
      gradient: "bg-gradient-to-br from-orange-400 to-orange-600",
    },
    {
      title: "Skor Ketahanan",
      desc: "Pantau progres kesehatan mental Anda",
      icon: BarChart3,
      path: "/resilience",
      gradient: "bg-gradient-to-br from-emerald-500 to-emerald-700",
    },
    {
      title: "Peringatan Dini",
      desc: "Pantau sinyal kesehatan mental",
      icon: AlertTriangle,
      path: "/alerts",
      gradient: "bg-gradient-to-br from-[#cc5833] to-[#8c3d24]",
    },
  ];

  return (
    <AppLayout>
      {/* Animasi Transisi Halaman/Mode */}
      <div className="max-w-2xl mx-auto space-y-5 pb-10 px-4">
        {/* Greeting */}
        <div className="space-y-1 pt-2 text-left">
          <h1 className="text-[28px] font-bold tracking-tight text-foreground">Hi, {firstName} 🌿</h1>
          <p className="text-muted-foreground text-sm">Mari kita jalani hari ini dengan penuh penerimaan.</p>
        </div>

        {/* --- NRIMO TRACKER --- */}
        <div 
          className="rounded-[36px] flex flex-col p-6 relative overflow-hidden min-h-[380px] shadow-[0_20px_40px_-18px_rgba(7,102,83,0.45)] ring-1 ring-white/40 dark:ring-white/10"
          style={{ backgroundImage: "url('/nrimo-bg.jpg')", backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="absolute inset-0 bg-black/15 pointer-events-none transition-opacity duration-500 dark:bg-black/30" />
          <div className="flex justify-between items-start w-full z-20 mb-2">
            <div className="text-left">
              <h2 className="text-white font-bold text-lg drop-shadow-md">Nrimo Tracker</h2>
              <p className="text-white/80 text-[10px] drop-shadow-sm font-medium">Pantau ketenanganmu hari ini</p>
            </div>
            
            {/* Widget Cuaca dengan Animasi Ikon */}
            <div className="liquid-glass rounded-2xl px-3 py-2 flex items-center gap-2 [--lg-bg:rgba(0,0,0,0.18)] [--lg-bg-2:rgba(0,0,0,0.08)]">
              <div className="relative w-4 h-4">
                <Sun className="w-4 h-4 text-yellow-300 absolute transition-all duration-700 dark:rotate-90 dark:scale-0 dark:opacity-0" />
                <Moon className="w-4 h-4 text-blue-200 absolute transition-all duration-700 rotate-[-90deg] scale-0 opacity-0 dark:rotate-0 dark:scale-100 dark:opacity-100" />
              </div>
              <div className="text-left font-medium text-white">
                <p className="text-[11px] leading-none">28°C</p>
                <p className="text-[8px] leading-none mt-1 opacity-70">Cerah, Jogja</p>
              </div>
            </div>
          </div>

          <div className="flex-1 w-full flex items-center justify-center relative z-10">
            <div className="h-60 w-60 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    <linearGradient id="sageGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#008c6b" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="#01451a" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius={75} outerRadius={95} dataKey="value" startAngle={90} endAngle={-270} stroke="none" cornerRadius={12}>
                    {chartData.map((_, index) => (
                      <Cell key={index} fill={index === 0 ? "url(#sageGrad)" : "rgba(255,255,255,0.2)"} className="transition-all duration-700" />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center text-center">
                <div className="liquid-glass [--lg-bg:rgba(0,0,0,0.2)] [--lg-bg-2:rgba(0,0,0,0.08)] w-[130px] h-[130px] rounded-full flex flex-col items-center justify-center px-4">
                  <p className="text-white font-medium text-[10px] leading-tight drop-shadow-md">
                    Teruslah berproses dan kamu akan <br/>
                    <span className="text-green-300 dark:text-green-400 font-bold text-[11px] transition-colors duration-500">bercahaya!</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --- MOOD TRACKER HORIZONTAL --- */}
        <div className="liquid-glass-card p-5 rounded-[30px]">
          <div className="flex items-center justify-between mb-4 px-1 text-left">
            <p className="text-[15px] font-semibold text-foreground">Apa perasaanmu?</p>
            <AnimatePresence mode="wait">
              {selectedMood !== null && (
                <motion.span 
                  key={selectedMood}
                  initial={{ opacity: 0, y: 6, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.9 }}
                  transition={ios.snappy}
                  className="text-[11px] font-semibold text-[#076653] dark:text-[#E3EF26] bg-[#076653]/10 dark:bg-white/10 px-3 py-1 rounded-full"
                >
                  {moods[selectedMood].label}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <div className="flex items-center justify-around gap-1">
            {moods.map((m, i) => (
              <motion.button
                key={i}
                whileTap={{ scale: 0.88 }}
                transition={ios.snappy}
                onClick={() => setSelectedMood(i)}
                aria-label={m.label}
                className="relative flex-1 flex flex-col items-center justify-center py-3 rounded-[20px]"
              >
                {selectedMood === i && (
                  <motion.div layoutId="mood-pill" transition={ios.bouncy} className="liquid-glass absolute inset-0 rounded-[20px]" />
                )}
                <motion.span
                  animate={{ scale: selectedMood === i ? 1.15 : 1 }}
                  transition={ios.bouncy}
                  className="text-3xl z-10 relative"
                >
                  {m.emoji}
                </motion.span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Menu Grid */}
        <div className="grid grid-cols-2 gap-3">
          {cards.map((card, idx) => (
            <motion.button 
              key={idx} 
              whileTap={{ scale: 0.95 }}
              transition={ios.snappy}
              onClick={() => navigate(card.path)} 
              className="liquid-glass-card p-4 text-left flex flex-col items-start rounded-[28px]"
            >
              <div className={`w-10 h-10 rounded-[14px] flex items-center justify-center mb-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] ${card.gradient}`}>
                <card.icon className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">{card.title}</h3>
              <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{card.desc}</p>
            </motion.button>
          ))}
        </div>

        {/* Wellness Tip */}
        <div className="liquid-glass-card p-5 rounded-[28px] text-left">
          <div className="flex items-start gap-3">
            <Heart className="w-5 h-5 text-[#076653] dark:text-[#E3EF26] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground italic">Nrimo ing Pandum</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                "Menerima apa yang ada dengan ikhlas adalah langkah awal menuju ketenangan jiwa."
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default DashboardPage;