-- Executa no SQL Editor do teu projeto Supabase.
-- As tabelas usam RLS: utilizadores só podem ler prognósticos publicados.
-- O papel admin tem de ser atribuído manualmente por ti (instruções no README).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role) values (new.id, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create table if not exists public.picks (
  id uuid primary key default gen_random_uuid(),
  sport text not null check (sport in ('Futebol','Ténis')),
  event_name text not null,
  competition text,
  market text not null,
  odds numeric(7,2) check (odds is null or odds >= 1.01),
  analysis text not null,
  event_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.picks enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Admin manages profiles" on public.profiles;
create policy "Admin manages profiles" on public.profiles
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Anyone authenticated reads published picks" on public.picks;
create policy "Anyone authenticated reads published picks" on public.picks
for select to authenticated using (status = 'published' or (select public.is_admin()));

drop policy if exists "Admin inserts picks" on public.picks;
create policy "Admin inserts picks" on public.picks
for insert to authenticated with check ((select public.is_admin()));

drop policy if exists "Admin updates picks" on public.picks;
create policy "Admin updates picks" on public.picks
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Admin deletes picks" on public.picks;
create policy "Admin deletes picks" on public.picks
for delete to authenticated using ((select public.is_admin()));

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.picks to authenticated;

-- Depois de criares a tua conta, executa este comando substituindo o email:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'TEU_EMAIL');
