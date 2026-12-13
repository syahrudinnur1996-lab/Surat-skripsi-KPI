-- Persuratan KPI UINKA: jalankan seluruh skrip ini di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text not null,
  username text unique,
  nim text unique,
  birth_info text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists birth_info text;
alter table public.profiles add column if not exists nim text;
update public.profiles p set email = u.email from auth.users u where p.id = u.id and p.email is null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id,email,full_name,username,nim,birth_info,role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name','Mahasiswa KPI'),
    nullif(new.raw_user_meta_data->>'username',''),
    nullif(new.raw_user_meta_data->>'nim',''),
    nullif(new.raw_user_meta_data->>'birth_info',''),
    'student'
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.letter_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  letter_type text not null,
  title text not null,
  category text not null check (category in ('otomatis','acc')),
  student_name text not null,
  student_nim text not null,
  form_data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected','issued')),
  assigned_dosen text,
  assigned_nipy text,
  admin_note text,
  rejection_reason text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists letter_requests_user_created_idx on public.letter_requests(user_id, created_at desc);
create index if not exists letter_requests_status_created_idx on public.letter_requests(status, created_at desc);

create or replace function public.is_kpi_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

alter table public.profiles enable row level security;
alter table public.letter_requests enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_kpi_admin());

drop policy if exists "profiles_update_student_self" on public.profiles;
create policy "profiles_update_student_self" on public.profiles for update to authenticated
using (id = auth.uid() and role = 'student')
with check (id = auth.uid() and role = 'student');

drop policy if exists "requests_read_owner_or_admin" on public.letter_requests;
create policy "requests_read_owner_or_admin" on public.letter_requests for select to authenticated
using (user_id = auth.uid() or public.is_kpi_admin());

drop policy if exists "requests_insert_owner" on public.letter_requests;
create policy "requests_insert_owner" on public.letter_requests for insert to authenticated
with check (user_id = auth.uid() and status in ('pending','issued'));

drop policy if exists "requests_update_admin" on public.letter_requests;
create policy "requests_update_admin" on public.letter_requests for update to authenticated
using (public.is_kpi_admin()) with check (public.is_kpi_admin());

-- Admin pertama: akun Auth harus sudah dibuat lebih dahulu.
-- Jalankan bagian ini setelah mengganti email jika berbeda.
update public.profiles
set full_name = 'Supriono', username = 'KPIUINKA', role = 'admin'
where email = 'syahrudinnur1996@gmail.com';

-- Verifikasi admin. Hasil harus menampilkan Supriono | KPIUINKA | admin.
select full_name, username, email, role from public.profiles where username = 'KPIUINKA';
