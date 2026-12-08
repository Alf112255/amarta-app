-- Jurnal yang lebih kaya: label aktivitas dan catatan syukur pada mood harian.
-- Jalankan SETELAH 20261207120000_amarta_history.sql (Supabase Dashboard -> SQL Editor -> Run).
-- Aman dijalankan ulang.

alter table public.mood_entries
  add column if not exists tags text[] not null default '{}',
  add column if not exists gratitude text;

alter table public.mood_entries drop constraint if exists mood_entries_tags_check;
alter table public.mood_entries
  add constraint mood_entries_tags_check check (cardinality(tags) <= 20);

alter table public.mood_entries drop constraint if exists mood_entries_gratitude_check;
alter table public.mood_entries
  add constraint mood_entries_gratitude_check check (char_length(gratitude) <= 500);
