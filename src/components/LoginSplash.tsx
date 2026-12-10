import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import AmartaLogo from "@/components/AmartaLogo";
import { useAuth } from "@/hooks/useAuth";
import meadow from "@/assets/exercise/meadow.webp";

/**
 * Transisi login yang menyambung: halaman login memudar ke layar "splash" (latar padang rumput +
 * logo kaca di tengah) sebelum pindah ke Google. Setelah kembali dari Google, aplikasi dibuka
 * dengan splash yang SAMA persis, menyapa pengguna, lalu logo naik & memudar memperlihatkan dasbor.
 */
const FLAG = "amarta_login_transition";

export function markLoginTransition() {
  try {
    sessionStorage.setItem(FLAG, String(Date.now()));
  } catch {
    /* abaikan */
  }
}

function takeLoginTransition(): boolean {
  try {
    const at = Number(sessionStorage.getItem(FLAG));
    // hanya bila login dimulai < 5 menit lalu (tab yang sama)
    return !!at && Date.now() - at < 5 * 60_000;
  } catch {
    return false;
  }
}

function clearLoginTransition() {
  try {
    sessionStorage.removeItem(FLAG);
  } catch {
    /* abaikan */
  }
  // warna latar sementara dari index.html (mencegah kilatan putih saat kembali dari Google)
  document.documentElement.style.removeProperty("background");
}

/** Latar + logo di tengah; dipakai di akhir halaman login dan di awal aplikasi setelah login. */
export function SplashScene({ children }: { children?: React.ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <img src={meadow} alt="" className="absolute inset-0 w-full h-full object-cover scale-110 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B2A22]/55 via-[#0B2A22]/35 to-[#F3F8EA]/70 dark:to-[#0B110F]/80" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-5">{children}</div>
    </div>
  );
}

export const SPLASH_LOGO_SIZE = 116;

/** Dipasang sekali di App: menampilkan sambutan setelah kembali dari login Google. */
export default function LoginWelcome() {
  const [active, setActive] = useState(takeLoginTransition);
  const [leaving, setLeaving] = useState(false);
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const name = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0];

  useEffect(() => {
    if (!active) return;
    // login gagal / dibatalkan: tutup tanpa sambutan
    if (!loading && !user) {
      clearLoginTransition();
      setActive(false);
      return;
    }
    if (user && pathname === "/dashboard") {
      const t = window.setTimeout(() => setLeaving(true), 900);
      return () => window.clearTimeout(t);
    }
    // pengaman: jangan pernah menutupi aplikasi terlalu lama
    const t = window.setTimeout(() => setLeaving(true), 6000);
    return () => window.clearTimeout(t);
  }, [active, loading, user, pathname]);

  return (
    <AnimatePresence
      onExitComplete={() => {
        clearLoginTransition();
      }}
    >
      {active && !leaving && (
        <motion.div
          key="welcome"
          className="fixed inset-0 z-[300]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55, ease: [0.32, 0.72, 0, 1], delay: 0.15 } }}
          aria-live="polite"
        >
          <SplashScene>
            <motion.div exit={{ y: -60, scale: 0.55, opacity: 0, transition: { duration: 0.6, ease: [0.32, 0.72, 0, 1] } }}>
              <AmartaLogo size={SPLASH_LOGO_SIZE} />
            </motion.div>
            <motion.p
              className="text-white text-lg font-semibold text-legible h-7"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: user ? 1 : 0, y: user ? 0 : 8 }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.3 } }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
            >
              {user ? `Selamat datang${name ? `, ${name}` : ""} 🌿` : ""}
            </motion.p>
          </SplashScene>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
