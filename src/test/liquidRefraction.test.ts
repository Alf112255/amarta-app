import { describe, expect, it } from "vitest";
import { spectrum } from "@/lib/liquidRefraction";

describe("spectrum (pita pelangi tepi kaca)", () => {
  it("bergerak dari merah ke ungu", () => {
    const [r0, g0, b0] = spectrum(0);
    expect(r0).toBeGreaterThan(g0);
    expect(r0).toBeGreaterThan(b0);
    const [r1, g1, b1] = spectrum(1);
    expect(b1).toBeGreaterThan(g1);
    expect(r1).toBeGreaterThan(g1); // ungu = biru + sedikit merah
    const [, gm] = spectrum(0.43); // ~120° = hijau
    expect(gm).toBeGreaterThan(spectrum(0.43)[0]);
  });

  it("selalu dalam rentang 0..1", () => {
    for (let u = -0.2; u <= 1.2; u += 0.05) {
      for (const c of spectrum(u)) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      }
    }
  });
});

import { averageFps, isLowEndDevice } from "@/lib/glassQuality";

describe("glassQuality", () => {
  it("menganggap perangkat dengan inti/RAM sedikit atau hemat data sebagai lemah", () => {
    expect(isLowEndDevice({ hardwareConcurrency: 4 } as Navigator)).toBe(true);
    expect(isLowEndDevice({ hardwareConcurrency: 8, deviceMemory: 2 } as unknown as Navigator)).toBe(true);
    expect(isLowEndDevice({ hardwareConcurrency: 8, connection: { saveData: true } } as unknown as Navigator)).toBe(true);
    expect(isLowEndDevice({ hardwareConcurrency: 8, deviceMemory: 8 } as unknown as Navigator)).toBe(false);
  });

  it("menghitung FPS rata-rata dan mengabaikan jeda panjang", () => {
    expect(Math.round(averageFps([16.7, 16.7, 16.7]))).toBe(60);
    expect(Math.round(averageFps([33.3, 33.3, 1000]))).toBe(30);
    expect(averageFps([])).toBe(60);
  });
});
