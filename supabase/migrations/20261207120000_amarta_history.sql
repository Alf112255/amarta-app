-- Riwayat AMARTA: analisis suara, mood harian + jurnal, dan percakapan chat.
-- Setiap baris milik satu pengguna; Row Level Security memastikan pengguna hanya bisa
-- membaca & mengubah datanya sendiri.
--
-- Cara menjalankan: Supabase Dashboard -> SQL Editor -> New query -> tempel isi file ini -> Run.
-- Aman dijalankan ulang (memakai IF NOT EXISTS / DROP POLICY IF EXISTS).

-- ---------------------------------------------------------------- analisis suara
create table if not exists public.voice_history (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at         timestamptz not null default now(),
  duration_sec       real,
  emotion_label      text,
  emotion_confidence real,
  emotion_probs      jsonb,            -- {"senang": 0.4, "sedih": 0.1, ...}
  acoustic           jsonb not null,   -- {"F0semitoneFrom27.5Hz_sma3nz_amean": 162.2, ...} (nilai tampilan)
  prediction         jsonb,            -- hasil model depresi (jika aktif)
  mood_label         text,             -- dari Gemini, mis. "Lelah dan Sedih"
  summary            text              -- ringkasan Gemini
);
create index if not exists voice_history_user_created_idx on public.voice_history (user_id, created_at desc);

-- ---------------------------------------------------------------- mood harian + jurnal
create table if not exists public.mood_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null default current_date,
  mood        smallint not null check (mood between 0 and 4),  -- 0 senang, 1 biasa, 2 sedih, 3 cemas, 4 marah
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, entry_date)                                 -- satu catatan per hari
);
create index if not exists mood_entries_user_date_idx on public.mood_entries (user_id, entry_date desc);

-- ---------------------------------------------------------------- percakapan chat
create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null check (char_length(content) <= 20000),
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_user_created_idx on public.chat_messages (user_id, created_at desc);

-- ---------------------------------------------------------------- keamanan (RLS)
alter table public.voice_history enable row level security;
alter table public.mood_entries  enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "voice_history: milik sendiri" on public.voice_history;
create policy "voice_history: milik sendiri" on public.voice_history
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "mood_entries: milik sendiri" on public.mood_entries;
create policy "mood_entries: milik sendiri" on public.mood_entries
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "chat_messages: milik sendiri" on public.chat_messages;
create policy "chat_messages: milik sendiri" on public.chat_messages
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.voice_history, public.mood_entries, public.chat_messages to authenticated;
