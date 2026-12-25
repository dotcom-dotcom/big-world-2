create table if not exists public.rank_auth (uid text primary key, hash text not null);
alter table public.rank_auth enable row level security;
-- Không tạo policy: chỉ khóa service_role (đặt ở SUPABASE_KEY trên server) đọc/ghi được.

create table if not exists public.accounts (id text primary key, data jsonb not null);
alter table public.accounts enable row level security;

grant select, insert, update on public.rank_auth, public.accounts to service_role;
