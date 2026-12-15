-- Rombo: gimnasio, grupos y jugadores.
-- Un entrenamiento puede tener parte de cancha (items), de gimnasio (gym) o las dos,
-- y se asigna a grupos y/o jugadores.

alter table public.sessions
  add column gym jsonb not null default '[]',
  add column period text not null default '',
  add column group_ids uuid[] not null default '{}',
  add column player_ids uuid[] not null default '{}';

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  category text not null default '',
  color text not null default '#2F6FDB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index groups_owner_idx on public.groups (owner_id, name);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  position text not null default '',
  notes text not null default '',
  group_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index players_owner_idx on public.players (owner_id, name);

create trigger groups_touch before update on public.groups for each row execute function public.touch_updated_at();
create trigger players_touch before update on public.players for each row execute function public.touch_updated_at();

-- Al borrar un grupo o un jugador, se lo saca de donde estaba asignado.
create function public.forget_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set group_ids = array_remove(group_ids, old.id) where owner_id = old.owner_id and old.id = any (group_ids);
  update public.sessions set group_ids = array_remove(group_ids, old.id) where owner_id = old.owner_id and old.id = any (group_ids);
  return old;
end;
$$;
create trigger groups_forget after delete on public.groups for each row execute function public.forget_group();

create function public.forget_player() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.sessions set player_ids = array_remove(player_ids, old.id) where owner_id = old.owner_id and old.id = any (player_ids);
  return old;
end;
$$;
create trigger players_forget after delete on public.players for each row execute function public.forget_player();

alter table public.groups enable row level security;
alter table public.players enable row level security;

create policy "grupos: leer propios" on public.groups for select to authenticated using ((select auth.uid()) = owner_id);
create policy "grupos: crear propios" on public.groups for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "grupos: editar propios" on public.groups for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "grupos: borrar propios" on public.groups for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "jugadores: leer propios" on public.players for select to authenticated using ((select auth.uid()) = owner_id);
create policy "jugadores: crear propios" on public.players for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "jugadores: editar propios" on public.players for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "jugadores: borrar propios" on public.players for delete to authenticated using ((select auth.uid()) = owner_id);
