import { motion } from "framer-motion";
import { Mic, MessageCircle, BarChart3, AlertTriangle, Heart } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import MoodCheckIn from "@/components/MoodCheckIn";
import NrimoTrackerLive from "@/components/NrimoTrackerLive";
import { ios } from "@/lib/motion";

const DashboardPage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || "Friend";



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
      {/* HP: satu kolom. Desktop (lg): dua kolom — Nrimo Tracker di kiri, mood & menu di kanan */}
      <div className="max-w-2xl lg:max-w-6xl mx-auto space-y-5 pb-10 px-4 lg:px-8">
        {/* Greeting */}
        <div className="space-y-1 pt-2 text-left">
          <h1 className="text-[28px] lg:text-4xl font-bold tracking-tight text-foreground">Hi, {firstName} 🌿</h1>
          <p className="text-muted-foreground text-sm">Mari kita jalani hari ini dengan penuh penerimaan.</p>
        </div>

        <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-6 lg:items-start">
        {/* --- NRIMO TRACKER (ritual harian, streak, mood, suara, tren 7 hari) --- */}
        <div className="lg:sticky lg:top-6">
          <NrimoTrackerLive />
        </div>

        <div className="space-y-5">
        {/* --- MOOD HARIAN (tersimpan ke Supabase) --- */}
        <MoodCheckIn />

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
        </div>
      </div>
    </AppLayout>
  );
};

export default DashboardPage;