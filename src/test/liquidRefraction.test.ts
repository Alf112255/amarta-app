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

import { getGlassPreference, setGlassPreference } from "@/lib/glassQuality";

describe("glassQuality", () => {
  it("bawaan penuh, hanya ringan bila dipilih pengguna", () => {
    localStorage.removeItem("amarta_glass_quality");
    expect(getGlassPreference()).toBe("full");
    localStorage.setItem("amarta_glass_quality", "auto"); // nilai lama dari versi sebelumnya
    expect(getGlassPreference()).toBe("full");
    setGlassPreference("lite");
    expect(getGlassPreference()).toBe("lite");
    expect(document.documentElement.classList.contains("lg-lite")).toBe(true);
    setGlassPreference("full");
    expect(getGlassPreference()).toBe("full");
    expect(document.documentElement.classList.contains("lg-lite")).toBe(false);
  });
});
