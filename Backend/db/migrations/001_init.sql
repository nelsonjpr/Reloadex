-- =============================================================
-- Reloadex — migración inicial Supabase (Fase 0)
-- Ejecutar en el SQL Editor de Supabase (idempotente).
-- Diseno: datos originales en `raw jsonb` + columnas editables;
-- derivados se construyen en FastAPI. Ver Docs/SCHEMA_SUPABASE.md.
-- =============================================================

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)));
  return new;
end;
$$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Se crea después de profiles: un cuerpo `language sql` se valida al crear la
-- función y, si la tabla aún no existe, Postgres falla con 42P01.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- ---------- pokemon (1561 filas) ----------
create table if not exists public.pokemon (
  id bigint primary key,
  name text not null,
  display_name text not null,
  description text,
  species text,
  height numeric(10, 3),
  weight numeric(10, 3),
  types text[] not null default '{}',
  hp smallint not null default 0 check (hp between 0 and 999),
  attack smallint not null default 0 check (attack between 0 and 999),
  defense smallint not null default 0 check (defense between 0 and 999),
  sp_attack smallint not null default 0 check (sp_attack between 0 and 999),
  sp_defense smallint not null default 0 check (sp_defense between 0 and 999),
  speed smallint not null default 0 check (speed between 0 and 999),
  abilities jsonb not null default '[]'::jsonb,
  form text,
  base_form bigint,
  form_label text,
  form_name text,
  area jsonb not null default '{}'::jsonb,
  generation text,
  region text,
  evolution_known boolean not null default false,
  prev_evolution bigint,
  evolutions jsonb not null default '[]'::jsonb,
  sprite jsonb not null default '{}'::jsonb,
  area_notes jsonb not null default '[]'::jsonb,
  raw jsonb not null,
  source_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint pokemon_types_cardinality check (cardinality(types) <= 2),
  constraint pokemon_description_length check (char_length(description) <= 4000)
);

-- Para bases ya migradas antes de esta version: anadir la columna de area.
alter table public.pokemon add column if not exists area jsonb not null default '{}'::jsonb;

create index if not exists pokemon_display_name_idx on public.pokemon (display_name);
create index if not exists pokemon_types_idx on public.pokemon using gin (types);
create index if not exists pokemon_generation_idx on public.pokemon (generation);

drop trigger if exists pokemon_set_updated_at on public.pokemon;
create trigger pokemon_set_updated_at
before update on public.pokemon
for each row execute function public.set_updated_at();

-- ---------- abilities (314) ----------
create table if not exists public.abilities (
  id integer primary key,
  key text not null unique,
  name text not null,
  description text,
  sort_es integer,
  raw jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists abilities_name_idx on public.abilities (name);
drop trigger if exists abilities_set_updated_at on public.abilities;
create trigger abilities_set_updated_at
before update on public.abilities
for each row execute function public.set_updated_at();

-- ---------- moves (866) ----------
create table if not exists public.moves (
  id text primary key,
  internal_id integer unique,
  name text not null,
  type text,
  power integer,
  accuracy integer,
  category text,
  description text,
  category_key text,
  item_id integer,
  tutor_index integer,
  pp_cost integer,
  raw jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint moves_description_length check (char_length(description) <= 4000)
);
create index if not exists moves_name_idx on public.moves (name);
drop trigger if exists moves_set_updated_at on public.moves;
create trigger moves_set_updated_at
before update on public.moves
for each row execute function public.set_updated_at();

-- ---------- items (821) ----------
create table if not exists public.items (
  id integer primary key,
  name text not null,
  category text,
  locations jsonb not null default '[]'::jsonb,
  raw jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists items_name_idx on public.items (name);
drop trigger if exists items_set_updated_at on public.items;
create trigger items_set_updated_at
before update on public.items
for each row execute function public.set_updated_at();

-- ---------- quests (144) ----------
create table if not exists public.quests (
  id text primary key,
  game_id integer,
  group_key text,
  group_label text,
  title text not null,
  description text,
  objectives jsonb not null default '[]'::jsonb,
  resolution text,
  raw jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint quests_description_length check (char_length(description) <= 4000)
);
create index if not exists quests_title_idx on public.quests (title);
drop trigger if exists quests_set_updated_at on public.quests;
create trigger quests_set_updated_at
before update on public.quests
for each row execute function public.set_updated_at();

-- ---------- documentos JSONB ----------
create table if not exists public.datasets (
  name text primary key,
  document jsonb not null,
  description text,
  version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists datasets_set_updated_at on public.datasets;
create trigger datasets_set_updated_at
before update on public.datasets
for each row execute function public.set_updated_at();

create table if not exists public.app_meta (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
drop trigger if exists app_meta_set_updated_at on public.app_meta;
create trigger app_meta_set_updated_at
before update on public.app_meta
for each row execute function public.set_updated_at();

-- ---------- auditoria (v2; sin politicas de cliente) ----------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  action text not null,
  changed_by uuid,
  changed_at timestamptz not null default now(),
  diff jsonb not null default '{}'::jsonb
);

-- ---------- grants base ----------
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.pokemon, public.abilities, public.moves,
  public.items, public.quests, public.datasets, public.app_meta to anon, authenticated;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.pokemon enable row level security;
alter table public.abilities enable row level security;
alter table public.moves enable row level security;
alter table public.items enable row level security;
alter table public.quests enable row level security;
alter table public.datasets enable row level security;
alter table public.app_meta enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "own profile or admin read" on public.profiles;
create policy "own profile or admin read" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

-- Lectura publica de contenido del juego
drop policy if exists "public read pokemon" on public.pokemon;
create policy "public read pokemon" on public.pokemon for select using (true);
drop policy if exists "public read abilities" on public.abilities;
create policy "public read abilities" on public.abilities for select using (true);
drop policy if exists "public read moves" on public.moves;
create policy "public read moves" on public.moves for select using (true);
drop policy if exists "public read items" on public.items;
create policy "public read items" on public.items for select using (true);
drop policy if exists "public read quests" on public.quests;
create policy "public read quests" on public.quests for select using (true);
drop policy if exists "public read datasets" on public.datasets;
create policy "public read datasets" on public.datasets for select using (true);
drop policy if exists "public read app_meta" on public.app_meta;
create policy "public read app_meta" on public.app_meta for select using (true);

-- Escritura solo para admin (ademas de la verificacion de JWT en FastAPI)
drop policy if exists "admin write pokemon" on public.pokemon;
create policy "admin write pokemon" on public.pokemon for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write abilities" on public.abilities;
create policy "admin write abilities" on public.abilities for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write moves" on public.moves;
create policy "admin write moves" on public.moves for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write items" on public.items;
create policy "admin write items" on public.items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write quests" on public.quests;
create policy "admin write quests" on public.quests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write datasets" on public.datasets;
create policy "admin write datasets" on public.datasets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write app_meta" on public.app_meta;
create policy "admin write app_meta" on public.app_meta for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Fin de 001_init.sql
