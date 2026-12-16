-- Rombo: link personal del jugador (sin cuenta), cobro por equipos y jugadores,
-- avisos, ejercicios de gimnasio propios, asistencia del entrenador y términos.

-- ------------------------------------------------------- link personal --
-- Cada jugador tiene un link secreto: lo abre sin crear cuenta y ve su plan.
alter table public.players
  add column access_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  add column last_seen_at timestamptz;

-- El registro dice quién lo cargó: el jugador desde su link o el entrenador (asistencia).
alter table public.workout_logs
  add column source text not null default 'player' check (source in ('player', 'coach'));

create or replace function public.fill_log_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach uuid;
begin
  select owner_id into coach from public.players where id = new.player_id;
  if coach is null or not exists (select 1 from public.sessions where id = new.session_id and owner_id = coach) then
    raise exception 'Entrenamiento o jugador inválido.';
  end if;
  new.owner_id := coach;
  new.source := case when (select auth.uid()) = coach then 'coach' else 'player' end;
  return new;
end;
$$;

-- La vinculación con cuenta queda reemplazada por el link personal.
revoke execute on function public.join_coach(text) from authenticated;

-- ---------------------------------------------------------- planes ------
-- Gratis: 1 equipo y 25 jugadores. Entrenador: 5 y 150. Club: sin tope.
-- Que los jugadores usen su link es libre en todos los planes.
create function public.plan_caps(p_plan text, out max_groups int, out max_players int)
language sql immutable set search_path = '' as $$
  select case p_plan when 'free' then 1 when 'coach' then 5 else null end,
         case p_plan when 'free' then 25 when 'coach' then 150 else null end;
$$;

create function public.enforce_plan_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p text;
  caps record;
  used int;
begin
  select plan into p from public.profiles where id = new.owner_id;
  select * into caps from public.plan_caps(coalesce(p, 'free'));
  if tg_table_name = 'groups' then
    select count(*) into used from public.groups where owner_id = new.owner_id;
    if caps.max_groups is not null and used >= caps.max_groups then
      raise exception 'Tu plan admite hasta % equipo(s). Pasate a un plan más grande para sumar otro.', caps.max_groups;
    end if;
  else
    select count(*) into used from public.players where owner_id = new.owner_id;
    if caps.max_players is not null and used >= caps.max_players then
      raise exception 'Tu plan admite hasta % jugadores. Pasate a un plan más grande para sumar más.', caps.max_players;
    end if;
  end if;
  return new;
end;
$$;
create trigger groups_plan_limit before insert on public.groups for each row execute function public.enforce_plan_limits();
create trigger players_plan_limit before insert on public.players for each row execute function public.enforce_plan_limits();

-- ---------------------------------------------------------- avisos ------
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 500),
  -- Vacío = para todos los jugadores del entrenador.
  group_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index notices_owner_idx on public.notices (owner_id, created_at desc);
alter table public.notices enable row level security;
create policy "avisos: leer propios" on public.notices for select to authenticated using ((select auth.uid()) = owner_id);
create policy "avisos: crear propios" on public.notices for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "avisos: editar propios" on public.notices for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "avisos: borrar propios" on public.notices for delete to authenticated using ((select auth.uid()) = owner_id);

-- Al borrar un grupo, sus avisos exclusivos se van y los compartidos lo olvidan.
create or replace function public.forget_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set group_ids = array_remove(group_ids, old.id) where owner_id = old.owner_id and old.id = any (group_ids);
  update public.sessions set group_ids = array_remove(group_ids, old.id) where owner_id = old.owner_id and old.id = any (group_ids);
  delete from public.notices where owner_id = old.owner_id and group_ids = array[old.id];
  update public.notices set group_ids = array_remove(group_ids, old.id) where owner_id = old.owner_id and old.id = any (group_ids);
  return old;
end;
$$;

-- ---------------------------------------------- gimnasio propio -------
create table public.gym_exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (category in ('fue', 'pot', 'pre', 'cor', 'sup', 'mov')),
  zones text[] not null default '{}',
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '' check (char_length(reps) <= 40),
  load text not null default '' check (char_length(load) <= 40),
  rest int not null default 60 check (rest between 0 and 900),
  materials text not null default '',
  steps text[] not null default '{}',
  keys text[] not null default '{}',
  purpose text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gym_exercises_owner_idx on public.gym_exercises (owner_id, updated_at desc);
create trigger gym_exercises_touch before update on public.gym_exercises for each row execute function public.touch_updated_at();
alter table public.gym_exercises enable row level security;
create policy "gimnasio: leer propios" on public.gym_exercises for select to authenticated using ((select auth.uid()) = owner_id);
create policy "gimnasio: crear propios" on public.gym_exercises for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "gimnasio: editar propios" on public.gym_exercises for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "gimnasio: borrar propios" on public.gym_exercises for delete to authenticated using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------- términos ----
alter table public.profiles add column accepted_terms_at timestamptz;

-- ------------------------------------------------ portal del jugador ----
-- Todo lo que el jugador ve desde su link. Nunca devuelve las notas privadas del entrenador.
create function public.player_portal(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pl public.players;
  res jsonb;
begin
  if p_token is null or char_length(p_token) < 20 then
    return null;
  end if;
  select * into pl from public.players where access_token = p_token;
  if not found then
    return null;
  end if;
  update public.players set last_seen_at = now() where id = pl.id;

  with s as (
    select * from public.sessions
    where owner_id = pl.owner_id and (pl.id = any (player_ids) or group_ids && pl.group_ids)
  ),
  ex_ids as (select distinct (jsonb_array_elements(items) ->> 'exerciseId') as id from s),
  gym_ids as (select distinct (jsonb_array_elements(gym) ->> 'exerciseId') as id from s)
  select jsonb_build_object(
    'player', jsonb_build_object('id', pl.id, 'owner_id', pl.owner_id, 'name', pl.name, 'position', pl.position, 'group_ids', pl.group_ids,
                                 'created_at', pl.created_at, 'updated_at', pl.updated_at),
    'coach', (select jsonb_build_object('full_name', full_name, 'club', club) from public.profiles where id = pl.owner_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'color', g.color)) from public.groups g where g.id = any (pl.group_ids)), '[]'),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'player_ids' - 'group_ids') from s), '[]'),
    'logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l where l.player_id = pl.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(e)) from public.exercises e where e.owner_id = pl.owner_id and e.id::text in (select id from ex_ids)), '[]'),
    'gym_exercises', coalesce((select jsonb_agg(to_jsonb(g)) from public.gym_exercises g where g.owner_id = pl.owner_id and g.id::text in (select id from gym_ids)), '[]'),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) - 'group_ids' order by n.created_at desc) from public.notices n
                         where n.owner_id = pl.owner_id and n.created_at > now() - interval '30 days'
                           and (n.group_ids = '{}' or n.group_ids && pl.group_ids)), '[]')
  ) into res;
  return res;
end;
$$;

-- El jugador guarda lo que hizo desde su link. Solo entrenamientos que tiene asignados.
create function public.player_save_log(
  p_token text, p_session uuid, p_done boolean, p_rpe int, p_minutes int, p_notes text, p_loads jsonb, p_date date
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pl public.players;
  r public.workout_logs;
begin
  select * into pl from public.players where access_token = p_token and char_length(coalesce(p_token, '')) >= 20;
  if not found then
    raise exception 'Link inválido. Pedile uno nuevo a tu entrenador.';
  end if;
  if not exists (
    select 1 from public.sessions
    where id = p_session and owner_id = pl.owner_id and (pl.id = any (player_ids) or group_ids && pl.group_ids)
  ) then
    raise exception 'Ese entrenamiento no está asignado a vos.';
  end if;
  if p_date is not null and (p_date > current_date + 1 or p_date < current_date - 120) then
    raise exception 'Fecha fuera de rango.';
  end if;
  insert into public.workout_logs (session_id, player_id, date, done, rpe, minutes, notes, loads)
  values (p_session, pl.id, coalesce(p_date, current_date), p_done, p_rpe, p_minutes, coalesce(p_notes, ''), coalesce(p_loads, '{}'))
  on conflict (session_id, player_id) do update
    set date = excluded.date, done = excluded.done, rpe = excluded.rpe, minutes = excluded.minutes,
        notes = excluded.notes, loads = excluded.loads
  returning * into r;
  update public.players set last_seen_at = now() where id = pl.id;
  return to_jsonb(r);
end;
$$;

-- El entrenador cambia el link si circuló de más (el anterior deja de andar).
create function public.renew_access_token(p_player uuid) returns public.players
language plpgsql security invoker set search_path = '' as $$
declare
  r public.players;
begin
  update public.players set access_token = replace(gen_random_uuid()::text, '-', '')
  where id = p_player and owner_id = (select auth.uid())
  returning * into r;
  if not found then
    raise exception 'Jugador no encontrado.';
  end if;
  return r;
end;
$$;

revoke execute on function public.enforce_plan_limits() from public, anon, authenticated;
revoke execute on function public.player_portal(text) from public;
grant execute on function public.player_portal(text) to anon, authenticated;
revoke execute on function public.player_save_log(text, uuid, boolean, int, int, text, jsonb, date) from public;
grant execute on function public.player_save_log(text, uuid, boolean, int, int, text, jsonb, date) to anon, authenticated;
revoke execute on function public.renew_access_token(uuid) from public, anon;
grant execute on function public.renew_access_token(uuid) to authenticated;
