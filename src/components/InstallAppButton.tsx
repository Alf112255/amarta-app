import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share, Smartphone, SquarePlus, X } from "lucide-react";
import { ios } from "@/lib/motion";

/** Tautan APK Android terbaru (dibangun otomatis oleh GitHub Actions) */
export const ANDROID_APK_URL = "https://github.com/Alf112255/amarta-app/releases/latest/download/AMARTA.apk";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = () => /Android/i.test(navigator.userAgent);
const isNativeApp = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/**
 * Tombol "Pasang aplikasi": memakai dialog pemasangan browser (Android/Chrome desktop),
 * petunjuk "Tambahkan ke Layar Utama" untuk iPhone, dan tautan APK untuk Android.
 * Tidak tampil jika aplikasi sudah terpasang / dibuka dari APK.
 */
const InstallAppButton = ({ compact = false }: { compact?: boolean }) => {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isStandalone() || isNativeApp());
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;
  const iosDevice = isIOS();
  if (!deferred && !iosDevice && !isAndroid()) return null; // browser tanpa dukungan pemasangan

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setDeferred(null);
    } else if (iosDevice) {
      setShowIosHelp(true);
    }
  };

  return (
    <div className="space-y-1.5">
      {(deferred || iosDevice) && (
        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={ios.snappy}
          onClick={install}
          className={`liquid-glass-tint w-full flex items-center gap-3 text-white font-semibold ${compact ? "px-3 py-2.5 rounded-2xl text-sm" : "p-4 rounded-[22px] text-xs"}`}
        >
          <Download className={`relative z-10 ${compact ? "w-[18px] h-[18px]" : "w-5 h-5"}`} />
          <span className="relative z-10">Pasang aplikasi AMARTA</span>
        </motion.button>
      )}
      {isAndroid() && (
        <a
          href={ANDROID_APK_URL}
          className={`w-full flex items-center gap-3 font-semibold text-foreground/80 hover:bg-foreground/5 transition-colors ${compact ? "px-3 py-2 rounded-2xl text-sm" : "p-4 rounded-[22px] text-xs"}`}
        >
          <Smartphone className={compact ? "w-[18px] h-[18px]" : "w-5 h-5"} /> Unduh APK Android
        </a>
      )}

      <AnimatePresence>
        {showIosHelp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10005] bg-black/40 backdrop-blur-sm flex items-end justify-center p-4"
            onClick={() => setShowIosHelp(false)}
          >
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={ios.sheet}
              onClick={(e) => e.stopPropagation()}
              className="liquid-glass-thick w-full max-w-sm rounded-[30px] p-6 mb-[env(safe-area-inset-bottom)] text-foreground"
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-lg">Pasang AMARTA di iPhone</p>
                  <button onClick={() => setShowIosHelp(false)} aria-label="Tutup" className="p-1.5 rounded-full hover:bg-foreground/5">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <ol className="mt-4 space-y-3 text-sm">
                  <li className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center shrink-0"><Share className="w-4 h-4" /></span>
                    Ketuk tombol <b>Bagikan</b> di bilah bawah Safari
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-foreground/10 flex items-center justify-center shrink-0"><SquarePlus className="w-4 h-4" /></span>
                    Pilih <b>Tambahkan ke Layar Utama</b>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-[#076653]/15 text-[#076653] flex items-center justify-center shrink-0 font-bold">✓</span>
                    Ketuk <b>Tambah</b>, lalu buka AMARTA dari layar utama
                  </li>
                </ol>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InstallAppButton;
