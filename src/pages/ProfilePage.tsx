import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Globe, LogOut, Moon, Phone, Sparkles, Sun, Trash2 } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import LiquidSwitch from "@/components/LiquidSwitch";
import GlassIcon, { type GlassIconKind } from "@/components/GlassIcon";
import AmartaLogo from "@/components/AmartaLogo";
import { useAlert } from "@/components/AlertPanel";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { clearChat, fetchChat, fetchMoods, fetchVoiceHistory } from "@/lib/history";
import { activityStreak, dateKey } from "@/lib/insights";
import { getGlassPreference, setGlassPreference, type GlassPreference } from "@/lib/glassQuality";
import { ios } from "@/lib/motion";

const EASE = [0.32, 0.72, 0, 1] as const;
const appear = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: EASE, delay: 0.04 + i * 0.05 },
});

/** Pilihan bersegmen kecil bergaya kaca. */
function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-1 rounded-2xl bg-foreground/[0.06]">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative flex-1 px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors ${value === o.value ? "text-foreground" : "text-muted-foreground"}`}
        >
          {value === o.value && <motion.span layoutId={`seg-${label}`} transition={ios.snappy} className="absolute inset-0 rounded-xl bg-background shadow-sm ring-1 ring-foreground/5" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

const Row = ({ icon, title, desc, right, onClick, danger }: { icon: React.ReactNode; title: string; desc?: string; right?: React.ReactNode; onClick?: () => void; danger?: boolean }) => {
  const Comp = onClick ? motion.button : motion.div;
  return (
    <Comp
      {...(onClick ? { whileTap: { scale: 0.98 }, transition: ios.snappy, onClick } : {})}
      className={`w-full flex items-center gap-3 px-4 py-3.5 text-left ${onClick ? "hover:bg-foreground/[0.03]" : ""}`}
    >
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${danger ? "bg-red-500/10 text-red-500" : "bg-foreground/[0.06] text-foreground/80"}`}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className={`block text-sm font-semibold ${danger ? "text-red-500" : "text-foreground"}`}>{title}</span>
        {desc && <span className="block text-[12px] text-muted-foreground mt-0.5 leading-snug">{desc}</span>}
      </span>
      {right ?? (onClick && <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />)}
    </Comp>
  );
};

const Section = ({ title, children, i }: { title: string; children: React.ReactNode; i: number }) => (
  <motion.section {...appear(i)}>
    <h2 className="px-2 mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{title}</h2>
    <div className="liquid-glass-card rounded-[26px] overflow-hidden divide-y divide-foreground/5">{children}</div>
  </motion.section>
);

const ProfilePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { confirm, alert, notify } = useAlert();
  const [glass, setGlass] = useState<GlassPreference>(getGlassPreference);

  const voicesQ = useQuery({ queryKey: ["voice-history-year"], queryFn: () => fetchVoiceHistory(365) });
  const moodsQ = useQuery({ queryKey: ["moods-year"], queryFn: () => fetchMoods(365) });
  const chatQ = useQuery({ queryKey: ["chat-recent"], queryFn: () => fetchChat(40) });

  const stats = useMemo(() => {
    const voices = voicesQ.data?.data ?? [];
    const moods = moodsQ.data?.data ?? [];
    const chats = chatQ.data?.data ?? [];
    const active = new Set<string>([
      ...voices.map((v) => dateKey(new Date(v.created_at))),
      ...moods.map((m) => m.entry_date),
      ...chats.filter((c) => c.role === "user" && c.created_at).map((c) => dateKey(new Date(c.created_at!))),
    ]);
    return { streak: activityStreak(active), journals: moods.length, voices: voices.length };
  }, [voicesQ.data, moodsQ.data, chatQ.data]);

  const meta = user?.user_metadata ?? {};
  const name: string = meta.full_name || meta.name || "Teman AMARTA";
  const avatar: string | undefined = meta.avatar_url || meta.picture;
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const since = user?.created_at ? new Date(user.created_at).toLocaleDateString("id-ID", { month: "long", year: "numeric" }) : null;

  const statCards: { icon: GlassIconKind; value: number; label: string }[] = [
    { icon: "flame", value: stats.streak, label: "hari beruntun" },
    { icon: "heart", value: stats.journals, label: "catatan jurnal" },
    { icon: "mic", value: stats.voices, label: "analisis suara" },
  ];

  const onGlass = (v: GlassPreference) => {
    setGlass(v);
    setGlassPreference(v);
  };

  const onClearChat = async () => {
    const ok = await confirm({ title: "Hapus riwayat chat?", message: "Semua percakapanmu dengan AMARTA akan dihapus permanen.", tone: "danger", icon: "trash", confirmText: "Hapus" });
    if (!ok) return;
    try {
      await clearChat();
      queryClient.invalidateQueries({ queryKey: ["chat-recent"] });
      notify({ title: "Riwayat chat dihapus" });
    } catch {
      alert({ title: "Gagal menghapus", message: "Periksa koneksi internetmu lalu coba lagi.", tone: "danger", icon: "error", confirmText: "Mengerti" });
    }
  };

  const onLogout = async () => {
    const ok = await confirm({
      title: "Keluar dari AMARTA?",
      message: "Riwayatmu tetap tersimpan. Masuk lagi dengan Google kapan saja untuk melanjutkan.",
      tone: "danger",
      icon: "logout",
      confirmText: "Keluar",
    });
    if (!ok) return;
    const { error } = await supabase.auth.signOut();
    if (!error) navigate("/login", { replace: true });
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full px-4 lg:px-8 pb-12 space-y-6">
        <PageHeader title="Profil" subtitle="Akun, pengaturan, dan datamu" />

        {/* Kartu profil */}
        <motion.div {...appear(0)} className="liquid-glass-card rounded-[30px] p-5 relative overflow-hidden">
          <div aria-hidden className="absolute -top-16 -right-10 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(184,238,106,0.35),transparent_65%)]" />
          <div className="relative z-10 flex items-center gap-4">
            <div className="relative w-[72px] h-[72px] shrink-0">
              {avatar ? (
                <img src={avatar} alt="" referrerPolicy="no-referrer" className="w-full h-full rounded-full object-cover ring-2 ring-white/70 shadow-md" />
              ) : (
                <div className="w-full h-full rounded-full liquid-glass flex items-center justify-center text-xl font-bold text-[#076653] dark:text-[#B9D36A]">
                  <span className="relative z-10">{initials}</span>
                </div>
              )}
              <span className="absolute -bottom-1 -right-1">
                <AmartaLogo size={26} light={false} />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold tracking-tight text-foreground truncate">{name}</p>
              {user?.email && <p className="text-sm text-muted-foreground truncate">{user.email}</p>}
              {since && <p className="text-[12px] text-muted-foreground mt-1">Bergabung sejak {since}</p>}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2 mt-5">
            {statCards.map((s) => (
              <div key={s.label} className="liquid-glass rounded-2xl px-2 py-3 flex flex-col items-center text-center">
                <GlassIcon kind={s.icon} size={26} className="relative z-10" />
                <span className="relative z-10 text-xl font-bold text-foreground tabular-nums mt-1">{s.value}</span>
                <span className="relative z-10 text-[11px] text-muted-foreground leading-tight">{s.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <Section title="Tampilan" i={1}>
          <Row
            icon={isDark ? <Moon className="w-[18px] h-[18px] text-blue-400" /> : <Sun className="w-[18px] h-[18px] text-yellow-500" />}
            title={isDark ? "Mode gelap" : "Mode terang"}
            right={<LiquidSwitch checked={isDark} onChange={toggleTheme} label="Mode gelap" />}
          />
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-foreground/[0.06] text-foreground/80 shrink-0">
                <Sparkles className="w-[18px] h-[18px]" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-foreground">Efek kaca</span>
                <span className="block text-[12px] text-muted-foreground leading-snug">Pilih "Ringan" bila animasi terasa patah-patah di HP-mu.</span>
              </span>
            </div>
            <Segmented
              label="Efek kaca"
              value={glass}
              onChange={onGlass}
              options={[
                { value: "auto", label: "Otomatis" },
                { value: "full", label: "Penuh" },
                { value: "lite", label: "Ringan" },
              ]}
            />
          </div>
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-foreground/[0.06] text-foreground/80 shrink-0">
                <Globe className="w-[18px] h-[18px]" />
              </span>
              <span className="block text-sm font-semibold text-foreground">Bahasa</span>
            </div>
            <Segmented
              label="Bahasa"
              value={language}
              onChange={setLanguage}
              options={[
                { value: "id", label: "Indonesia" },
                { value: "en", label: "English" },
              ]}
            />
          </div>
        </Section>

        <Section title="Data & privasi" i={2}>
          <Row icon={<GlassIcon kind="heart" size={20} />} title="Jurnal & kalender mood" desc="Lihat dan ubah catatan harianmu" onClick={() => navigate("/mood")} />
          <Row icon={<GlassIcon kind="chart" size={20} />} title="Dasbor ketahanan" desc="Ringkasan dari mood & analisis suara" onClick={() => navigate("/resilience")} />
          <Row icon={<Trash2 className="w-[18px] h-[18px]" />} title="Hapus riwayat chat" desc="Percakapan dengan AMARTA dihapus permanen" onClick={onClearChat} danger />
        </Section>

        <Section title="Bantuan" i={3}>
          <Row
            icon={<Phone className="w-[18px] h-[18px]" />}
            title="Butuh bantuan segera?"
            desc="SEJIWA 119 ext. 8 — layanan konseling gratis"
            right={
              <a href="tel:119" className="px-3 py-1.5 rounded-full bg-[#076653] text-white text-[12px] font-semibold shrink-0">
                Telepon
              </a>
            }
          />
          <Row icon={<AmartaLogo size={22} light={false} />} title="Tentang AMARTA" desc="Teman setia kesehatan mentalmu · AMARTA bukan pengganti tenaga profesional." />
        </Section>

        <motion.div {...appear(4)}>
          <motion.button
            whileTap={{ scale: 0.98 }}
            transition={ios.snappy}
            onClick={onLogout}
            className="liquid-glass-card w-full rounded-[22px] py-3.5 flex items-center justify-center gap-2 text-red-500 font-semibold"
          >
            <LogOut className="w-[18px] h-[18px] relative z-10" />
            <span className="relative z-10">Keluar</span>
          </motion.button>
        </motion.div>
      </div>
    </AppLayout>
  );
};

export default ProfilePage;
