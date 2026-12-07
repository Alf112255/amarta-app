import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import amartaLogo from "@/assets/amarta-logo.png";
import heroBg from "@/assets/hero-bg.jpg";
import AmbientBackground from "@/components/AmbientBackground";
import { ios } from "@/lib/motion";

const LoginPage = () => {
  const { t } = useLanguage();
  const { signInWithGoogle } = useAuth();

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden isolate">
      <AmbientBackground />
      <div
        className="absolute inset-0 bg-cover bg-center opacity-20"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div className="absolute inset-0 gradient-calm opacity-50" />

      <div className="relative z-10 flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ios.smooth}
          className="liquid-glass-card w-full max-w-sm text-center space-y-8 rounded-[36px] p-8"
        >
          <motion.img
            src={amartaLogo}
            alt="AMARTA"
            className="w-24 h-24 mx-auto animate-float"
          />
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t("auth.welcome")}</h1>
            <p className="text-muted-foreground mt-2">{t("auth.subtitle")}</p>
          </div>

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="hero"
              size="xl"
              className="w-full"
              onClick={signInWithGoogle}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {t("auth.login")}
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
