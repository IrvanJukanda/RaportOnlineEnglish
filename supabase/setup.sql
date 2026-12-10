-- Jalankan sekali di Supabase: menu SQL Editor -> New query -> tempel -> Run
-- Membuat 2 tabel untuk Raport Online. Aman dijalankan ulang.

create table if not exists public.app_data (
  id          text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.photos (
  name        text primary key,
  mime        text not null,
  data        text not null,          -- isi foto dalam base64
  created_at  timestamptz not null default now()
);

-- Kunci tabel: tanpa policy, hanya server (secret / service_role key) yang bisa membaca & menulis.
-- Kunci publik (anon / publishable) TIDAK bisa mengakses data siswa.
alter table public.app_data enable row level security;
alter table public.photos   enable row level security;

grant select, insert, update, delete on public.app_data to service_role;
grant select, insert, update, delete on public.photos   to service_role;
