import { useMemo } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle, Info, LifeBuoy, Phone, Stethoscope } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import HistoryNotice from "@/components/HistoryNotice";
import { ios } from "@/lib/motion";
import { fetchMoods, fetchVoiceHistory } from "@/lib/history";
import { alerts as computeAlerts, type Alert } from "@/lib/insights";

const LEVEL_STYLE: Record<Alert["level"], { icon: React.ElementType; chip: string; ring: string; label: string }> = {
  help: { icon: LifeBuoy, chip: "bg-red-500/15 text-red-600 dark:text-red-400", ring: "ring-1 ring-red-500/30", label: "Perlu perhatian" },
  warning: { icon: AlertTriangle, chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400", ring: "ring-1 ring-amber-500/25", label: "Waspada" },
  info: { icon: Info, chip: "bg-[#076653]/10 text-[#076653] dark:text-[#E3EF26]", ring: "", label: "Info" },
};

const AlertsPage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const voicesQ = useQuery({ queryKey: ["voice-history"], queryFn: () => fetchVoiceHistory(70) });
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });
  const voices = useMemo(() => voicesQ.data?.data ?? [], [voicesQ.data]);
  const moods = useMemo(() => moodsQ.data?.data ?? [], [moodsQ.data]);
  const list = useMemo(() => computeAlerts(voices, moods), [voices, moods]);
  const loading = voicesQ.isLoading || moodsQ.isLoading;
  const hasData = voices.length > 0 || moods.length > 0;
  const needsHelp = list.some((a) => a.level !== "info");

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-4 px-4 pb-16">
        <PageHeader title={t("alert.title")} subtitle="Sinyal dini dari mood & suaramu, 14 hari terakhir" />
        <HistoryNotice missingTables={!!(voicesQ.data?.missingTables || moodsQ.data?.missingTables)} />

        {loading ? (
          <div className="liquid-glass-card rounded-[28px] py-10 text-center text-sm text-muted-foreground">Memuat…</div>
        ) : !hasData ? (
          <div className="liquid-glass-card rounded-[28px] text-center py-10 px-6">
            <p className="text-foreground font-semibold">Belum ada data untuk dipantau</p>
            <p className="text-sm text-muted-foreground mt-1.5">Catat mood harian atau rekam suaramu, nanti AMARTA akan memberi tahu jika ada pola yang perlu diperhatikan.</p>
            <button onClick={() => navigate("/voice")} className="liquid-glass-tint mt-5 rounded-full px-5 py-3 text-sm font-semibold text-white">
              <span className="relative z-10">Rekam suara sekarang</span>
            </button>
          </div>
        ) : list.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ios.smooth}
            className="liquid-glass-card rounded-[28px] text-center py-10 px-6"
          >
            <div className="liquid-glass-tint w-16 h-16 rounded-full mx-auto flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-white relative z-10" />
            </div>
            <p className="text-foreground font-semibold mt-4">{t("alert.none")}</p>
          </motion.div>
        ) : (
          <div className="space-y-3">
            {list.map((alert, i) => {
              const style = LEVEL_STYLE[alert.level];
              return (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...ios.smooth, delay: i * 0.06 }}
                  className={`liquid-glass-card rounded-[24px] p-5 flex gap-3 ${style.ring}`}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${style.chip}`}>
                    <style.icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1.5 ${style.chip}`}>{style.label}</span>
                    <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{alert.desc}</p>
                  </div>
                </motion.div>
              );
            })}

            {needsHelp && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button onClick={() => navigate("/consultation")} className="liquid-glass rounded-full py-3 text-sm font-semibold text-foreground flex items-center justify-center gap-2">
                  <Stethoscope className="w-4 h-4 relative z-10" /><span className="relative z-10">Konsultasi</span>
                </button>
                <a href="tel:119" className="liquid-glass rounded-full py-3 text-sm font-semibold text-foreground flex items-center justify-center gap-2">
                  <Phone className="w-4 h-4 relative z-10" /><span className="relative z-10">SEJIWA 119</span>
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default AlertsPage;
