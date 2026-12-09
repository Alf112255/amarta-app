/**
 * Cuaca untuk Nrimo Tracker.
 * - Suhu & kondisi: Open-Meteo (gratis, tanpa API key)
 * - Nama tempat: BigDataCloud reverse geocoding versi klien (gratis, tanpa API key)
 * Lokasi hanya diminta saat pengguna mengetuk tombol cuaca, lalu disimpan di HP agar
 * kunjungan berikutnya tidak perlu bertanya lagi. Hasil cuaca disimpan 30 menit.
 */
import { useCallback, useEffect, useState } from "react";
import type { WeatherKind } from "@/components/GlassWeatherIcon";

/** `code` = kode cuaca WMO, `isDay` = siang/malam di lokasi (tidak ada di cache versi lama). */
export type Weather = { temp: number; desc: string; place: string; code?: number; isDay?: boolean };
type Coords = { lat: number; lon: number };

const GEO_KEY = "amarta_geo";
const CACHE_KEY = "amarta_weather";
const CACHE_MS = 30 * 60_000;

/** Kode cuaca WMO -> deskripsi singkat */
export function describeWeather(code: number): string {
  if (code === 0) return "Cerah";
  if (code <= 2) return "Cerah berawan";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Berkabut";
  if (code >= 51 && code <= 57) return "Gerimis";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Hujan";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Bersalju";
  if (code >= 95) return "Badai petir";
  return "Berawan";
}

/** Pilih ikon cuaca 3D dari kode WMO (atau dari deskripsi untuk data cache lama). */
export function weatherKind(w: Pick<Weather, "code" | "desc" | "isDay">, nightFallback = false): WeatherKind {
  const night = w.isDay === undefined ? nightFallback : !w.isDay;
  const code = w.code ?? DESC_TO_CODE[w.desc] ?? 3;
  if (code === 0) return night ? "clear-night" : "clear-day";
  if (code <= 2) return night ? "partly-night" : "partly-day";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

const DESC_TO_CODE: Record<string, number> = {
  Cerah: 0,
  "Cerah berawan": 2,
  Berawan: 3,
  Berkabut: 45,
  Gerimis: 51,
  Hujan: 61,
  Bersalju: 71,
  "Badai petir": 95,
};

async function fetchWeather({ lat, lon }: Coords): Promise<Weather> {
  const [w, g] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=auto`).then((r) => {
      if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
      return r.json();
    }),
    fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  const place = (g?.city || g?.locality || g?.principalSubdivision || "Lokasimu").replace(/^(Kabupaten|Kota) /, "");
  return {
    temp: Math.round(w.current.temperature_2m),
    desc: describeWeather(w.current.weather_code),
    place,
    code: w.current.weather_code,
    isDay: w.current.is_day === 1,
  };
}

const readJson = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export type WeatherState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; weather: Weather }
  | { status: "unavailable" };

export function useWeather() {
  const [state, setState] = useState<WeatherState>(() => {
    const cached = readJson<{ at: number; weather: Weather }>(CACHE_KEY);
    return cached && Date.now() - cached.at < CACHE_MS ? { status: "ready", weather: cached.weather } : { status: "idle" };
  });

  const load = useCallback(async (coords: Coords) => {
    setState({ status: "loading" });
    try {
      const weather = await fetchWeather(coords);
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), weather }));
      setState({ status: "ready", weather });
    } catch {
      setState({ status: "unavailable" });
    }
  }, []);

  // Jika lokasi pernah diizinkan, perbarui otomatis tanpa bertanya lagi
  useEffect(() => {
    if (state.status !== "idle") return;
    const coords = readJson<Coords>(GEO_KEY);
    if (coords) load(coords);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Dipanggil saat pengguna mengetuk tombol cuaca */
  const request = useCallback(() => {
    if (!("geolocation" in navigator)) return setState({ status: "unavailable" });
    setState({ status: "loading" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Dibulatkan ±1 km: cukup untuk cuaca, tidak menyimpan lokasi persis
        const coords = { lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100 };
        localStorage.setItem(GEO_KEY, JSON.stringify(coords));
        load(coords);
      },
      () => setState({ status: "unavailable" }),
      { timeout: 10_000, maximumAge: 60 * 60_000 },
    );
  }, [load]);

  return { state, request };
}
