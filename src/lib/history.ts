/**
 * Akses data riwayat AMARTA di Supabase (analisis suara, mood harian, chat).
 * Semua tabel dilindungi Row Level Security: setiap pengguna hanya melihat datanya sendiri.
 * Jika tabel belum dibuat (migrasi belum dijalankan), fungsi baca mengembalikan data kosong
 * dengan penanda `missingTables` agar UI bisa menampilkan petunjuk, bukan error.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { dateKey, type MoodRecord, type VoiceRecord } from "@/lib/insights";

type PgError = { code?: string; message?: string } | null;

export const isMissingTable = (error: PgError) =>
  !!error && (error.code === "42P01" || error.code === "PGRST205" || /could not find the table/i.test(error.message ?? ""));

export type Loaded<T> = { data: T; missingTables: boolean };

// ------------------------------------------------------------------ analisis suara
type AnalysisLike = {
  duration_sec: number;
  acoustic: { id: string; value: number }[];
  emotion?: { label: string; confidence: number; probabilities: Record<string, number> };
  prediction?: unknown;
  interpretation: null | { mood_label: string; summary: string };
};

export async function saveVoiceAnalysis(result: AnalysisLike): Promise<{ ok: boolean; missingTables: boolean }> {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return { ok: false, missingTables: false };
  const { error } = await supabase.from("voice_history").insert({
    duration_sec: result.duration_sec,
    emotion_label: result.emotion?.label ?? null,
    emotion_confidence: result.emotion?.confidence ?? null,
    emotion_probs: (result.emotion?.probabilities ?? null) as Json,
    acoustic: Object.fromEntries(result.acoustic.map((a) => [a.id, a.value])) as Json,
    prediction: (result.prediction ?? null) as Json,
    mood_label: result.interpretation?.mood_label ?? null,
    summary: result.interpretation?.summary ?? null,
  });
  if (error) console.error("Gagal menyimpan riwayat analisis:", error);
  return { ok: !error, missingTables: isMissingTable(error) };
}

export async function fetchVoiceHistory(days = 70): Promise<Loaded<VoiceRecord[]>> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("voice_history")
    .select("created_at, emotion_label, emotion_probs, acoustic, prediction, mood_label, summary")
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (error) {
    if (!isMissingTable(error)) throw error;
    return { data: [], missingTables: true };
  }
  return {
    data: (data ?? []).map((r) => ({
      created_at: r.created_at,
      emotion_label: r.emotion_label,
      emotion_probs: (r.emotion_probs as Record<string, number> | null) ?? null,
      acoustic: (r.acoustic as Record<string, number>) ?? {},
      prediction: (r.prediction as VoiceRecord["prediction"]) ?? null,
      mood_label: r.mood_label,
      summary: r.summary,
    })),
    missingTables: false,
  };
}

// ------------------------------------------------------------------ mood harian
export async function fetchMoods(days = 120): Promise<Loaded<MoodRecord[]>> {
  const since = dateKey(new Date(Date.now() - days * 86_400_000));
  const { data, error } = await supabase
    .from("mood_entries")
    .select("*")
    .gte("entry_date", since)
    .order("entry_date", { ascending: true });
  if (error) {
    if (!isMissingTable(error)) throw error;
    return { data: [], missingTables: true };
  }
  return {
    data: (data ?? []).map((r) => ({
      entry_date: r.entry_date,
      mood: r.mood,
      note: r.note,
      tags: r.tags ?? [],
      gratitude: r.gratitude ?? null,
    })),
    missingTables: false,
  };
}

export type JournalExtras = { tags?: string[]; gratitude?: string | null };

/**
 * Simpan/ubah mood untuk satu tanggal (satu catatan per hari). Tanggal memakai zona waktu HP pengguna.
 * Label & catatan syukur hanya dikirim jika diisi, agar tetap jalan sebelum migrasi jurnal dijalankan.
 */
export async function saveMood(entryDate: string, mood: number, note: string | null, extras: JournalExtras = {}) {
  const row: Database["public"]["Tables"]["mood_entries"]["Insert"] = {
    entry_date: entryDate,
    mood,
    note: note?.trim() ? note.trim() : null,
    updated_at: new Date().toISOString(),
  };
  if (extras.tags !== undefined) row.tags = extras.tags;
  if (extras.gratitude !== undefined) row.gratitude = extras.gratitude?.trim() ? extras.gratitude.trim() : null;
  const { error } = await supabase.from("mood_entries").upsert(row, { onConflict: "user_id,entry_date" });
  if (error) {
    if (error.code === "PGRST204" || /column .* does not exist|could not find the '(tags|gratitude)' column/i.test(error.message)) {
      throw new Error("Fitur label & syukur belum aktif. Jalankan migrasi jurnal di Supabase.");
    }
    throw error;
  }
}

// ------------------------------------------------------------------ chat
export type ChatRow = { role: "user" | "assistant"; content: string; created_at?: string };

export async function fetchChat(limit = 100): Promise<Loaded<ChatRow[]>> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("role, content, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (!isMissingTable(error)) throw error;
    return { data: [], missingTables: true };
  }
  return { data: (data ?? []).reverse(), missingTables: false };
}

export async function saveChatMessage(role: ChatRow["role"], content: string) {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return;
  const { error } = await supabase.from("chat_messages").insert({ role, content });
  if (error && !isMissingTable(error)) console.error("Gagal menyimpan pesan chat:", error);
}

export async function clearChat() {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return;
  // RLS membatasi penghapusan hanya ke pesan milik pengguna ini
  const { error } = await supabase.from("chat_messages").delete().eq("user_id", auth.session.user.id);
  if (error && !isMissingTable(error)) throw error;
}
