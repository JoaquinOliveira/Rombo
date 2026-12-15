-- Rombo: esquema inicial. Cada entrenador ve y edita solo lo suyo.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  club text not null default '',
  role text not null default 'Entrenador',
  bio text not null default '',
  categories text[] not null default '{}',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  phase text not null check (phase in ('cal', 'tec', 'tac', 'jue', 'fis', 'vca')),
  minutes int not null default 15 check (minutes between 1 and 120),
  players text not null default '',
  ages text[] not null default '{}',
  materials text not null default '',
  steps text[] not null default '{}',
  keys text[] not null default '{}',
  variant text not null default '',
  diagram jsonb not null default '{"field":"zone","items":[],"lines":[]}',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercises_owner_idx on public.exercises (owner_id, updated_at desc);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null default '',
  category text not null default '',
  goal text not null default '',
  date date,
  items jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sessions_owner_idx on public.sessions (owner_id, updated_at desc);

-- updated_at automático
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger exercises_touch before update on public.exercises for each row execute function public.touch_updated_at();
create trigger sessions_touch before update on public.sessions for each row execute function public.touch_updated_at();

-- Seguridad por filas
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.sessions enable row level security;

create policy "perfil: leer el propio" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: crear el propio" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "perfil: editar el propio" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "ejercicios: leer propios o públicos" on public.exercises for select to authenticated using ((select auth.uid()) = owner_id or is_public);
create policy "ejercicios: crear propios" on public.exercises for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "ejercicios: editar propios" on public.exercises for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "ejercicios: borrar propios" on public.exercises for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "sesiones: leer propias" on public.sessions for select to authenticated using ((select auth.uid()) = owner_id);
create policy "sesiones: crear propias" on public.sessions for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "sesiones: editar propias" on public.sessions for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "sesiones: borrar propias" on public.sessions for delete to authenticated using ((select auth.uid()) = owner_id);
