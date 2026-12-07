import { describe, it, expect } from "vitest";
import {
  alerts, dailyScores, dateKey, latestVoiceWithin, resilience, voiceValence, weeklyTrends,
  type MoodRecord, type VoiceRecord,
} from "@/lib/insights";

// "Hari ini" tetap: Senin, 7 Desember 2026, 20.00 waktu lokal
const TODAY = new Date(2026, 11, 7, 20, 0, 0);
const daysAgo = (n: number, hour = 10) => new Date(2026, 11, 7 - n, hour, 0, 0);

const voice = (n: number, probs: Record<string, number>, extra: Partial<VoiceRecord> = {}): VoiceRecord => ({
  created_at: daysAgo(n).toISOString(),
  emotion_label: Object.entries(probs).sort((a, b) => b[1] - a[1])[0][0],
  emotion_probs: probs,
  acoustic: { "F0semitoneFrom27.5Hz_sma3nz_stddevNorm": 0.2, VoicedSegmentsPerSec: 2 },
  prediction: null,
  ...extra,
});
const mood = (n: number, m: number): MoodRecord => ({ entry_date: dateKey(daysAgo(n)), mood: m });

describe("voiceValence", () => {
  it("menghitung nilai dari peluang emosi", () => {
    expect(voiceValence(voice(0, { senang: 1 }))).toBeCloseTo(1);
    expect(voiceValence(voice(0, { sedih: 1 }))).toBeCloseTo(0.1);
    expect(voiceValence(voice(0, { senang: 0.5, sedih: 0.5 }))).toBeCloseTo(0.55);
  });

  it("mencampur perkiraan PHQ-8 jika ada", () => {
    const v = voice(0, { senang: 1 }, { prediction: { phq8_estimate: 24 } });
    expect(voiceValence(v)).toBeCloseTo(0.5); // (1 + 0) / 2
  });

  it("null jika tidak ada data emosi maupun prediksi", () => {
    expect(voiceValence({ ...voice(0, { senang: 1 }), emotion_label: null, emotion_probs: null })).toBeNull();
  });
});

describe("dailyScores & resilience", () => {
  it("menggabungkan suara dan mood per hari (zona waktu lokal)", () => {
    const days = dailyScores([voice(0, { senang: 1 })], [mood(0, 2)], 3, TODAY);
    expect(days).toHaveLength(3);
    expect(days[2].date).toBe("2026-12-07");
    expect(days[2].score).toBe(60); // (1 + 0.2) / 2
    expect(days[0].score).toBeNull();
  });

  it("tanpa data -> status 'Belum ada data'", () => {
    const r = resilience([], [], TODAY);
    expect(r.score).toBeNull();
    expect(r.status.tone).toBe("none");
  });

  it("menghitung skor & perubahan dari minggu lalu", () => {
    const voices = [voice(1, { senang: 1 }), voice(2, { senang: 1 }), voice(9, { sedih: 1 }), voice(10, { sedih: 1 })];
    const r = resilience(voices, [], TODAY);
    expect(r.score).toBe(100);
    expect(r.previous).toBe(10);
    expect(r.change).toBe(90);
    expect(r.activeDays).toBe(2);
    expect(r.status.label).toBe("Stabil");
  });
});

describe("alerts", () => {
  it("kosong jika belum ada data", () => {
    expect(alerts([], [], TODAY)).toEqual([]);
  });

  it("peringatan suara berat 3 hari berturut-turut", () => {
    const voices = [voice(0, { sedih: 1 }), voice(1, { takut: 1 }), voice(2, { sedih: 0.8, netral: 0.2 })];
    const ids = alerts(voices, [], TODAY).map((a) => a.id);
    expect(ids).toContain("voice-streak");
  });

  it("hari tanpa data memutus rangkaian", () => {
    const voices = [voice(0, { sedih: 1 }), voice(1, { sedih: 1 }), voice(3, { sedih: 1 })];
    expect(alerts(voices, [], TODAY).map((a) => a.id)).not.toContain("voice-streak");
  });

  it("peringatan mood negatif berturut-turut", () => {
    const ids = alerts([], [mood(0, 3), mood(1, 2), mood(2, 4)], TODAY).map((a) => a.id);
    expect(ids).toContain("mood-streak");
  });

  it("indikasi depresi diprioritaskan paling atas", () => {
    const voices = [
      voice(0, { sedih: 1 }, { prediction: { phq8_estimate: 14, indicated: true } }),
      voice(1, { sedih: 1 }),
      voice(2, { sedih: 1 }),
    ];
    const list = alerts(voices, [], TODAY);
    expect(list[0].id).toBe("depression-indicated");
    expect(list[0].level).toBe("help");
  });

  it("nada makin datar dibanding minggu lalu", () => {
    const flat = { acoustic: { "F0semitoneFrom27.5Hz_sma3nz_stddevNorm": 0.1 } };
    const lively = { acoustic: { "F0semitoneFrom27.5Hz_sma3nz_stddevNorm": 0.3 } };
    const voices = [
      voice(0, { netral: 1 }, flat), voice(1, { netral: 1 }, flat),
      voice(8, { netral: 1 }, lively), voice(9, { netral: 1 }, lively),
    ];
    expect(alerts(voices, [], TODAY).map((a) => a.id)).toContain("monotone");
  });

  it("pengingat jika lama tidak check-in", () => {
    const list = alerts([voice(10, { senang: 1 })], [], TODAY);
    expect(list.map((a) => a.id)).toContain("idle");
  });
});

describe("weeklyTrends", () => {
  it("mengelompokkan per minggu (Senin) dengan emosi dominan & rata-rata fitur", () => {
    const voices = [voice(0, { senang: 1 }), voice(1, { sedih: 1 }), voice(2, { sedih: 1 })];
    const weeks = weeklyTrends(voices, [], 2, TODAY);
    expect(weeks).toHaveLength(2);
    // 7 Des 2026 = Senin -> minggu terakhir hanya berisi hari ini
    expect(weeks[1].weekStart).toBe("2026-12-07");
    expect(weeks[1].emotions).toEqual({ senang: 1 });
    expect(weeks[0].emotions).toEqual({ sedih: 2 });
    expect(weeks[0].metrics.rate).toBe(2);
    expect(weeks[1].label).toBe("7 Des");
  });
});

describe("latestVoiceWithin", () => {
  it("mengambil analisis terbaru dalam rentang jam", () => {
    const recent = { ...voice(0, { sedih: 1 }), created_at: new Date(2026, 11, 7, 18).toISOString() };
    expect(latestVoiceWithin([voice(3, { senang: 1 }), recent], 12, TODAY)).toBe(recent);
    expect(latestVoiceWithin([voice(3, { senang: 1 })], 12, TODAY)).toBeNull();
  });
});
