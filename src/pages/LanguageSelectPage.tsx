import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import AmartaLogo from "@/components/AmartaLogo";
import AmbientBackground from "@/components/AmbientBackground";
import { ios } from "@/lib/motion";

const LanguageSelectPage = () => {
  const { setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const handleSelect = (lang: "en" | "id") => {
    setLanguage(lang);
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative isolate">
      <AmbientBackground />
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={ios.smooth}
        className="liquid-glass-card w-full max-w-sm text-center space-y-8 rounded-[36px] p-8"
      >
        <motion.div
          className="w-20 h-20 mx-auto"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...ios.smooth, delay: 0.15 }}
        >
          <AmartaLogo size={80} />
        </motion.div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">AMARTA</h1>
          <p className="text-muted-foreground mt-2">{t("app.tagline")}</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-muted-foreground">{t("lang.select")}</p>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="outline"
              size="lg"
              className="liquid-glass w-full justify-between rounded-full border-0 bg-transparent hover:bg-white/20"
              onClick={() => handleSelect("id")}
            >
              <span className="text-2xl">🇮🇩</span>
              <span className="flex-1">Bahasa Indonesia</span>
            </Button>
          </motion.div>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="outline"
              size="lg"
              className="liquid-glass w-full justify-between rounded-full border-0 bg-transparent hover:bg-white/20"
              onClick={() => handleSelect("en")}
            >
              <span className="text-2xl">🇬🇧</span>
              <span className="flex-1">English</span>
            </Button>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

export default LanguageSelectPage;
