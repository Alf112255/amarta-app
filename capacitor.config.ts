import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Aplikasi Android AMARTA (Capacitor).
 * APK memuat situs AMARTA yang sudah tayang, sehingga aplikasi selalu ikut ter-update setiap kali
 * situs di-deploy tanpa perlu memasang ulang APK. Jika tidak ada koneksi, ditampilkan offline.html.
 */
const config: CapacitorConfig = {
  appId: "id.amarta.app",
  appName: "AMARTA",
  webDir: "dist",
  server: {
    url: "https://amarta-app.vercel.app/dashboard",
    errorPath: "offline.html",
    androidScheme: "https",
    allowNavigation: ["amarta-app.vercel.app", "*.supabase.co"],
  },
  android: {
    backgroundColor: "#F4F8EC",
  },
  plugins: {
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
