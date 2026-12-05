-- Supabase SQL Editor: có thể chạy thủ công; server.js cũng tự tạo bảng nếu chưa có.
create table if not exists public.rank_players (
  uid text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists rank_players_rp_idx on public.rank_players (((data->>'rp')::integer) desc);
