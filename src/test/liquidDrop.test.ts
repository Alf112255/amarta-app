import { describe, expect, it } from "vitest";
import { dropScale, stepDrop } from "@/lib/liquidDrop";

const simulate = (dist: number, size = 40) => {
  const s = { target: dist, a: 0, b: 0, va: 0, vb: 0 };
  let maxMain = 1;
  let minMain = 1;
  let frames = 0;
  let settled = false;
  while (!settled && frames < 600) {
    settled = stepDrop(s, 1 / 60);
    const { main } = dropScale(s.a, s.b, size);
    maxMain = Math.max(maxMain, main);
    minMain = Math.min(minMain, main);
    frames++;
  }
  return { s, maxMain, minMain, ms: (frames * 1000) / 60, settled };
};

describe("liquidDrop", () => {
  it("sedikit memanjang saat meluncur lalu diam di tujuan tanpa goyang", () => {
    const r = simulate(126);
    expect(r.settled).toBe(true);
    expect(r.s.a).toBeCloseTo(126, 0);
    expect(r.maxMain).toBeGreaterThan(1.05);
    expect(r.maxMain).toBeLessThan(1.25);
    expect(r.minMain).toBeGreaterThanOrEqual(0.94);
    expect(r.ms).toBeLessThan(600);
  });

  it("bekerja ke dua arah dan tidak molor berlebihan pada lompatan jauh", () => {
    const r = simulate(-295);
    expect(r.settled).toBe(true);
    expect(r.s.b).toBeCloseTo(-295, 0);
    expect(r.maxMain).toBeLessThanOrEqual(1.4);
  });

  it("menjaga volume: memanjang -> menyempit, memendek -> menggembung (dibatasi)", () => {
    expect(dropScale(0, 8, 40).cross).toBeCloseTo(1 / Math.sqrt(1.2), 2);
    expect(dropScale(0, 80, 40).main).toBe(1.4);
    expect(dropScale(0, 80, 40).cross).toBe(0.9);
    expect(dropScale(0, -20, 40).main).toBe(0.94);
    expect(dropScale(0, -20, 40).cross).toBeCloseTo(1 / Math.sqrt(0.94), 3);
    expect(dropScale(0, -20, 40).offset).toBe(-10);
  });
});
