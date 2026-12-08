import { describe, it, expect } from "vitest";
import { EXERCISES, positionAt, recommend, stepStart, totalSeconds, weekSummary } from "@/lib/exercises";

const byId = (id: string) => EXERCISES.find((e) => e.id === id)!;

describe("exercises", () => {
  it("durasi total", () => {
    expect(totalSeconds(byId("box"))).toBe(16 * 15); // 4 menit
    expect(totalSeconds(byId("478"))).toBe(19 * 8);
    expect(totalSeconds(byId("grounding"))).toBe(170);
  });

  it("posisi aba-aba pernapasan kotak", () => {
    const box = byId("box");
    expect(positionAt(box, 0)).toMatchObject({ index: 0, cycle: 0, remainingInStep: 4 });
    expect(positionAt(box, 5.2)).toMatchObject({ index: 1, cycle: 0, remainingInStep: 3 });
    expect(positionAt(box, 16 + 9)).toMatchObject({ index: 2, cycle: 1 });
    expect(positionAt(box, 16 * 15 - 0.1)).toMatchObject({ index: 3, cycle: 14 });
  });

  it("posisi langkah grounding & awal langkah", () => {
    const g = byId("grounding");
    expect(positionAt(g, 10).index).toBe(0);
    expect(positionAt(g, 41).index).toBe(1);
    expect(stepStart(g, 2)).toBe(75);
    expect(positionAt(g, 169.9).index).toBe(4);
  });

  it("rekomendasi sesuai waktu & mood", () => {
    expect(recommend(9, 3).id).toBe("grounding");
    expect(recommend(22, null).id).toBe("478");
    expect(recommend(14, 2).id).toBe("bodyscan");
    expect(recommend(9, 0).id).toBe("box");
  });

  it("ringkasan minggu ini", () => {
    const now = new Date(2026, 11, 8, 12);
    const log = [
      { id: "box", at: new Date(2026, 11, 7).toISOString(), secs: 240 },
      { id: "478", at: new Date(2026, 11, 3).toISOString(), secs: 150 },
      { id: "box", at: new Date(2026, 10, 20).toISOString(), secs: 240 },
    ];
    expect(weekSummary(log, now)).toEqual({ count: 2, minutes: 7 });
  });
});
