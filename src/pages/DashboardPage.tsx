import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import MoodCheckIn from "@/components/MoodCheckIn";
import NrimoTrackerLive from "@/components/NrimoTrackerLive";
import { ios } from "@/lib/motion";
import GlassIcon from "@/components/GlassIcon";
import { morphStyle, withViewTransition } from "@/lib/viewTransition";

const DashboardPage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || "Friend";
  const avatarUrl: string | undefined = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;



  const cards = [
    {
      title: t("dashboard.voice"),
      desc: t("dashboard.voice.desc"),
      icon: "mic" as const,
      path: "/voice",
    },
    {
      title: t("dashboard.chat"),
      desc: t("dashboard.chat.desc"),
      icon: "chat" as const,
      path: "/chat",
    },
    {
      title: "Skor Ketahanan",
      desc: "Pantau progres kesehatan mental Anda",
      icon: "chart" as const,
      path: "/resilience",
    },
    {
      title: "Peringatan Dini",
      desc: "Pantau sinyal kesehatan mental",
      icon: "alert" as const,
      path: "/alerts",
    },
  ];

  return (
    <AppLayout>
      {/* HP: satu kolom. Desktop (lg): dua kolom — Nrimo Tracker di kiri, mood & menu di kanan */}
      <div className="max-w-2xl lg:max-w-6xl mx-auto space-y-5 pb-10 px-4 lg:px-8">
        {/* Greeting */}
        <div className="pt-2 text-left flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1 className="text-[28px] lg:text-4xl font-bold tracking-tight text-foreground">Hi, {firstName} 🌿</h1>
            <p className="text-muted-foreground text-sm">Mari kita jalani hari ini dengan penuh penerimaan.</p>
          </div>
          <motion.button
            whileTap={{ scale: 0.92 }}
            transition={ios.snappy}
            onClick={() => navigate("/profile")}
            aria-label="Buka profil"
            className="liquid-glass w-11 h-11 rounded-full shrink-0 flex items-center justify-center overflow-hidden mt-1"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="relative z-10 w-full h-full object-cover rounded-full" />
            ) : (
              <span className="relative z-10 text-sm font-bold text-[#076653] dark:text-[#B9D36A]">{firstName.slice(0, 1).toUpperCase()}</span>
            )}
          </motion.button>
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
              // kartu ini berubah bentuk (morph) menjadi judul halaman tujuan
              onClick={() => withViewTransition(() => navigate(card.path))}
              style={morphStyle(card.path)}
              className="liquid-glass-card p-4 text-left flex flex-col items-start rounded-[28px]"
            >
              <div className="w-10 h-10 flex items-center justify-center mb-3">
                <GlassIcon kind={card.icon} size={38} />
              </div>
              <h3 className="font-semibold text-sm text-foreground">{card.title}</h3>
              <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{card.desc}</p>
            </motion.button>
          ))}
        </div>

        {/* Wellness Tip */}
        <div className="liquid-glass-card p-5 rounded-[28px] text-left">
          <div className="flex items-start gap-3">
            <GlassIcon kind="heart" size={24} className="mt-0.5 flex-shrink-0" />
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