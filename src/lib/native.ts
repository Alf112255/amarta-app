/**
 * Integrasi aplikasi Android (Capacitor). Di browser biasa semua fungsi di sini tidak melakukan apa pun.
 *
 * Login Google: Google memblokir login di dalam WebView aplikasi ("disallowed_useragent"),
 * jadi di APK halaman login Google dibuka di Chrome Custom Tab. Setelah berhasil, Supabase
 * mengalihkan ke `id.amarta.app://login-callback#...` yang membuka kembali aplikasi; token dari
 * alamat itu dipakai untuk membuat sesi di WebView.
 */
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { supabase } from "@/integrations/supabase/client";

export const NATIVE_AUTH_REDIRECT = "id.amarta.app://login-callback";

export const isNativeApp = () => Capacitor.isNativePlatform();

export async function signInWithGoogleNative() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (data?.url) await Browser.open({ url: data.url, presentationStyle: "popover" });
}

/** Ambil sesi dari alamat callback (mendukung alur PKCE `?code=` maupun token di `#...`) */
export async function completeNativeSignIn(url: string): Promise<boolean> {
  if (!url.startsWith(NATIVE_AUTH_REDIRECT)) return false;
  const parsed = new URL(url.replace(NATIVE_AUTH_REDIRECT, "https://callback.local"));
  const code = parsed.searchParams.get("code");
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const errorDesc = parsed.searchParams.get("error_description") ?? hash.get("error_description");
  if (errorDesc) throw new Error(errorDesc);

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } else {
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return false;
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  }
  return true;
}

let initialized = false;

/** Dipanggil sekali saat aplikasi dimulai */
export function initNative() {
  if (initialized || !isNativeApp()) return;
  initialized = true;

  App.addListener("appUrlOpen", async ({ url }) => {
    try {
      if (await completeNativeSignIn(url)) {
        await Browser.close().catch(() => undefined);
        window.location.replace("/dashboard");
      }
    } catch (e) {
      console.error("Login di aplikasi gagal:", e);
      await Browser.close().catch(() => undefined);
      window.location.replace("/login");
    }
  });

  // Tombol kembali Android: mundur satu halaman, atau keluar dari aplikasi di halaman awal
  App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack && !["/dashboard", "/login", "/"].includes(window.location.pathname)) window.history.back();
    else App.exitApp();
  });
}
