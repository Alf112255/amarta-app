import { useRef } from "react";
import { useLiquidRefraction } from "@/lib/liquidRefraction";
import { useScrolling } from "@/lib/useScrolling";

/**
 * Lapisan kaca untuk elemen ".glass-clear.glass-layered" (navbar, tombol menu):
 *  1. penguat warna latar (selalu aktif, ringan);
 *  2. pembiasan + pelangi tepi yang muncul HANYA saat pengguna menggulir — konten yang lewat di
 *     belakang kaca tampak melengkung di tepinya dengan semburat pelangi, seperti iOS. Saat diam,
 *     lapisan ini memudar sehingga kaca kembali clear dan tidak membebani HP.
 * Kedua lapisan harus berada langsung di dalam elemen berkaca (yang tidak punya backdrop-filter
 * sendiri) agar bisa "melihat" konten halaman di belakangnya.
 */
export default function ScrollGlassLayers({ radius }: { radius: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const scrolling = useScrolling();
  const glass = useLiquidRefraction(ref, { radius, bezel: 16, scale: 38, blur: 0, dispersion: 0.4, lightIntensity: 0.7, rainbow: 0.25 });
  return (
    <>
      <span aria-hidden className="glass-clear-backdrop" />
      <span
        ref={ref}
        aria-hidden
        className="absolute inset-0 rounded-[inherit] pointer-events-none"
        style={{ ...glass, opacity: scrolling && glass.backdropFilter ? 1 : 0, transition: "opacity 0.25s ease" }}
      />
    </>
  );
}
