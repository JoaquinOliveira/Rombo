-- Rombo: base completa. Pegá TODO esto en Supabase → SQL Editor → New query → Run.
-- Se corre una sola vez, en un proyecto nuevo.

-- ===== 20261215000000_init.sql =====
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

-- ===== 20261216000000_gym_groups.sql =====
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

-- ===== 20261217000000_seguimiento.sql =====
-- Rombo: jugadores vinculados, registro de entrenamientos y planes.
-- Paga el entrenador; el plan limita cuántos jugadores pueden vincularse.

-- ------------------------------------------------------------------ planes --
alter table public.profiles
  add column plan text not null default 'free' check (plan in ('free', 'coach', 'club'));

-- El plan solo lo cambia el sistema de cobro (service_role), nunca el usuario.
create function public.protect_plan() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    if tg_op = 'INSERT' then
      new.plan := 'free';
    else
      new.plan := old.plan;
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_protect_plan before insert or update on public.profiles for each row execute function public.protect_plan();

create function public.plan_limit(p_plan text) returns int
language sql immutable set search_path = '' as $$
  select case p_plan when 'free' then 5 when 'coach' then 30 else null end;
$$;

-- ------------------------------------------------------------- vinculación --
create function public.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    end loop;
    exit when not exists (select 1 from public.players where invite_code = code);
  end loop;
  return code;
end;
$$;

alter table public.players
  add column invite_code text not null unique default public.new_invite_code(),
  add column linked_user_id uuid references auth.users (id) on delete set null;
create index players_linked_idx on public.players (linked_user_id) where linked_user_id is not null;

-- El entrenador puede desvincular, pero vincular solo pasa por join_coach (con el código).
create function public.protect_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.linked_user_id is not null
     and (tg_op = 'INSERT' or new.linked_user_id is distinct from old.linked_user_id)
     and coalesce(current_setting('rombo.joining', true), '') <> 'on' then
    raise exception 'La vinculación se hace con el código del jugador.';
  end if;
  return new;
end;
$$;
create trigger players_protect_link before insert or update on public.players for each row execute function public.protect_link();

-- Fichas de jugador vinculadas al usuario actual.
create function public.my_player_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.players where linked_user_id = (select auth.uid());
$$;

-- Entrenamientos que el usuario actual tiene asignados (a él o a sus grupos).
create function public.my_session_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id
  from public.sessions s
  join public.players p on p.owner_id = s.owner_id
  where p.linked_user_id = (select auth.uid())
    and (p.id = any (s.player_ids) or s.group_ids && p.group_ids);
$$;

create function public.join_coach(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  pl public.players;
  coach_plan text;
  lim int;
  used int;
begin
  if me is null then
    raise exception 'Tenés que entrar con tu cuenta.';
  end if;
  select * into pl from public.players where invite_code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'El código no existe. Revisalo con tu entrenador.';
  end if;
  if pl.linked_user_id = me then
    return pl.id;
  end if;
  if pl.linked_user_id is not null then
    raise exception 'Ese código ya lo usó otra cuenta. Pedile uno nuevo a tu entrenador.';
  end if;
  if pl.owner_id = me then
    raise exception 'Ese código es de un jugador tuyo: mandáselo a él.';
  end if;
  select plan into coach_plan from public.profiles where id = pl.owner_id;
  lim := public.plan_limit(coalesce(coach_plan, 'free'));
  select count(*) into used from public.players where owner_id = pl.owner_id and linked_user_id is not null;
  if lim is not null and used >= lim then
    raise exception 'Tu entrenador llegó al tope de jugadores vinculados de su plan.';
  end if;
  perform set_config('rombo.joining', 'on', true);
  update public.players set linked_user_id = me where id = pl.id;
  perform set_config('rombo.joining', 'off', true);
  return pl.id;
end;
$$;

create function public.renew_invite_code(p_player uuid) returns public.players
language plpgsql security invoker set search_path = '' as $$
declare
  r public.players;
begin
  update public.players set invite_code = public.new_invite_code()
  where id = p_player and owner_id = (select auth.uid())
  returning * into r;
  if not found then
    raise exception 'Jugador no encontrado.';
  end if;
  return r;
end;
$$;

revoke execute on function public.join_coach(text) from public, anon;
grant execute on function public.join_coach(text) to authenticated;
revoke execute on function public.my_player_ids() from public, anon;
grant execute on function public.my_player_ids() to authenticated;
revoke execute on function public.my_session_ids() from public, anon;
grant execute on function public.my_session_ids() to authenticated;

-- El jugador ve su ficha, lo que le asignaron y el nombre de su entrenador.
create policy "jugadores: el vinculado ve su ficha" on public.players for select to authenticated
  using (linked_user_id = (select auth.uid()));
create policy "sesiones: el jugador ve las asignadas" on public.sessions for select to authenticated
  using (id in (select public.my_session_ids()));
create policy "perfil: el jugador ve a su entrenador" on public.profiles for select to authenticated
  using (id in (select owner_id from public.players where linked_user_id = (select auth.uid())));

-- ------------------------------------------------------ registro (logs) --
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null default auth.uid(),
  date date not null default current_date,
  done boolean not null default true,
  rpe int check (rpe between 1 and 10),
  minutes int check (minutes between 0 and 600),
  notes text not null default '' check (char_length(notes) <= 1000),
  loads jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, player_id)
);
create index workout_logs_owner_idx on public.workout_logs (owner_id, date desc);
create index workout_logs_player_idx on public.workout_logs (player_id, date desc);
create trigger workout_logs_touch before update on public.workout_logs for each row execute function public.touch_updated_at();

-- El dueño del registro es siempre el entrenador del jugador, y la sesión tiene que ser suya.
create function public.fill_log_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach uuid;
begin
  select owner_id into coach from public.players where id = new.player_id;
  if coach is null or not exists (select 1 from public.sessions where id = new.session_id and owner_id = coach) then
    raise exception 'Entrenamiento o jugador inválido.';
  end if;
  new.owner_id := coach;
  return new;
end;
$$;
create trigger workout_logs_owner before insert or update on public.workout_logs for each row execute function public.fill_log_owner();

alter table public.workout_logs enable row level security;

create policy "registros: el entrenador ve los de sus jugadores" on public.workout_logs for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "registros: el entrenador carga" on public.workout_logs for insert to authenticated
  with check (player_id in (select id from public.players where owner_id = (select auth.uid())));
create policy "registros: el entrenador edita" on public.workout_logs for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (player_id in (select id from public.players where owner_id = (select auth.uid())));
create policy "registros: el entrenador borra" on public.workout_logs for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "registros: el jugador ve los suyos" on public.workout_logs for select to authenticated
  using (player_id in (select public.my_player_ids()));
create policy "registros: el jugador carga los suyos" on public.workout_logs for insert to authenticated
  with check (player_id in (select public.my_player_ids()) and session_id in (select public.my_session_ids()));
create policy "registros: el jugador edita los suyos" on public.workout_logs for update to authenticated
  using (player_id in (select public.my_player_ids()))
  with check (player_id in (select public.my_player_ids()) and session_id in (select public.my_session_ids()));

-- ===== 20261218000000_cerrar_funciones.sql =====
-- Funciones que solo usan los triggers: nadie las puede llamar desde la API.
revoke execute on function public.fill_log_owner() from public, anon, authenticated;
revoke execute on function public.forget_group() from public, anon, authenticated;
revoke execute on function public.forget_player() from public, anon, authenticated;
revoke execute on function public.protect_plan() from public, anon, authenticated;
revoke execute on function public.protect_link() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.renew_invite_code(uuid) from public, anon;
grant execute on function public.renew_invite_code(uuid) to authenticated;

-- ===== 20261219000000_mejoras.sql =====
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

-- ===== 20261220000000_solo_entrenador.sql =====
-- El entrenador es el único que registra entrenamientos y pesos; el jugador solo mira.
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
  if (select auth.uid()) is distinct from coach then
    new.source := 'player';
  elsif tg_op = 'UPDATE' then
    new.source := old.source;
  else
    new.source := 'coach';
  end if;
  return new;
end;
$$;
revoke execute on function public.fill_log_owner() from public, anon, authenticated;

-- El jugador solo mira: lo que queda registrado lo confirma el entrenador.
drop function public.player_save_log(text, uuid, boolean, int, int, text, jsonb, date);
drop policy "registros: el jugador carga los suyos" on public.workout_logs;
drop policy "registros: el jugador edita los suyos" on public.workout_logs;

-- ===== 20261221000000_series_reales.sql =====
-- Lo que hizo cada jugador en cada ejercicio de gimnasio: series y repeticiones reales
-- (clave: uid del ítem de la rutina). Los kilos siguen en "loads".
alter table public.workout_logs add column work jsonb not null default '{}';

-- ===== 20261222000000_sin_precios.sql =====
-- Mientras no se cobre, la cuenta gratis tiene el mismo tope que la de Entrenador.
create or replace function public.plan_caps(p_plan text, out max_groups int, out max_players int)
language sql immutable set search_path = '' as $$
  select case p_plan when 'free' then 5 when 'coach' then 5 else null end,
         case p_plan when 'free' then 150 when 'coach' then 150 else null end;
$$;

-- ===== 20261223000000_partidos_lesiones_tests.sql =====
-- Lesionados, partidos y tests físicos.

-- Estado del jugador: disponible, lesionado o en vuelta progresiva.
alter table public.players
  add column status text not null default 'ok' check (status in ('ok', 'injured', 'return')),
  add column status_note text not null default '' check (char_length(status_note) <= 140),
  add column status_since date;

-- Un partido es una sesión de otro tipo: rival, condición y resultado.
alter table public.sessions
  add column kind text not null default 'training' check (kind in ('training', 'match')),
  add column rival text not null default '' check (char_length(rival) <= 80),
  add column venue text not null default '' check (venue in ('', 'local', 'visitante', 'neutral')),
  add column result text not null default '' check (char_length(result) <= 20);

-- En el partido: goles. Y si faltó por estar lesionado (no cuenta como falta).
alter table public.workout_logs
  add column goals int check (goals between 0 and 20),
  add column injured boolean not null default false;

-- Tests físicos: un valor por jugador, test y fecha.
create table public.fitness_tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  player_id uuid not null references public.players (id) on delete cascade,
  date date not null,
  test text not null check (char_length(test) between 1 and 40),
  value numeric not null check (value >= 0 and value < 100000),
  created_at timestamptz not null default now()
);
create index fitness_tests_owner_idx on public.fitness_tests (owner_id, date desc);
create index fitness_tests_player_idx on public.fitness_tests (player_id, test, date);
alter table public.fitness_tests enable row level security;

create policy "tests: leer propios" on public.fitness_tests for select to authenticated using ((select auth.uid()) = owner_id);
create policy "tests: crear propios" on public.fitness_tests for insert to authenticated
  with check ((select auth.uid()) = owner_id and exists (select 1 from public.players p where p.id = player_id and p.owner_id = (select auth.uid())));
create policy "tests: editar propios" on public.fitness_tests for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id and exists (select 1 from public.players p where p.id = player_id and p.owner_id = (select auth.uid())));
create policy "tests: borrar propios" on public.fitness_tests for delete to authenticated using ((select auth.uid()) = owner_id);

-- El link del jugador también muestra su estado y sus tests.
create or replace function public.player_portal(p_token text) returns jsonb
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
                                 'status', pl.status, 'status_note', pl.status_note, 'status_since', pl.status_since,
                                 'created_at', pl.created_at, 'updated_at', pl.updated_at),
    'coach', (select jsonb_build_object('full_name', full_name, 'club', club) from public.profiles where id = pl.owner_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'color', g.color)) from public.groups g where g.id = any (pl.group_ids)), '[]'),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'player_ids' - 'group_ids') from s), '[]'),
    'logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l where l.player_id = pl.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(e)) from public.exercises e where e.owner_id = pl.owner_id and e.id::text in (select id from ex_ids)), '[]'),
    'gym_exercises', coalesce((select jsonb_agg(to_jsonb(g)) from public.gym_exercises g where g.owner_id = pl.owner_id and g.id::text in (select id from gym_ids)), '[]'),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) - 'group_ids' order by n.created_at desc) from public.notices n
                         where n.owner_id = pl.owner_id and n.created_at > now() - interval '30 days'
                           and (n.group_ids = '{}' or n.group_ids && pl.group_ids)), '[]'),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'player_id', t.player_id, 'date', t.date, 'test', t.test, 'value', t.value, 'created_at', t.created_at) order by t.date)
                       from public.fitness_tests t where t.player_id = pl.id), '[]')
  ) into res;
  return res;
end;
$$;

-- ===== 20261224000000_horarios.sql =====
-- Horarios fijos de cada grupo: [{ "day": 1-7 (lunes = 1), "time": "18:00", "kind": "field" | "gym" | "both" }].
alter table public.groups
  add column schedule jsonb not null default '[]'::jsonb
  check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 21);

-- ===== 20261225000000_clubes.sql =====
-- Clubes: varios entrenadores comparten jugadores, grupos, sesiones, asistencias y tests.
-- Cada cosa sigue teniendo su dueño (quien la creó), pero los compañeros de club la ven y la editan.

-- ------------------------------------------------------------- tablas --
create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  -- Un entrenador está en un solo club a la vez.
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role text not null default 'coach' check (role in ('admin', 'coach')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;

-- ---------------------------------------------------------- funciones --
create function public.my_club_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select club_id from public.club_members where user_id = (select auth.uid());
$$;

-- Yo y mis compañeros de club.
create function public.teammates() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select (select auth.uid())
  union
  select m.user_id from public.club_members m
  where m.club_id = (select club_id from public.club_members where user_id = (select auth.uid()));
$$;

-- Dos entrenadores comparten datos si son el mismo o están en el mismo club.
create function public.same_club(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a = b or exists (
    select 1 from public.club_members x join public.club_members y on x.club_id = y.club_id
    where x.user_id = a and y.user_id = b
  );
$$;

-- Los dueños de un entrenador: él y su club (para el link del jugador).
create function public.club_owners(coach uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select coach
  union
  select m.user_id from public.club_members m
  where m.club_id = (select club_id from public.club_members where user_id = coach);
$$;

create function public.new_club_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    end loop;
    exit when not exists (select 1 from public.clubs where invite_code = code);
  end loop;
  return code;
end;
$$;
alter table public.clubs alter column invite_code set default public.new_club_code();

-- Editar algo de un compañero no le cambia el dueño.
create function public.keep_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.owner_id := old.owner_id;
  return new;
end;
$$;
create trigger sessions_keep_owner before update on public.sessions for each row execute function public.keep_owner();
create trigger groups_keep_owner before update on public.groups for each row execute function public.keep_owner();
create trigger players_keep_owner before update on public.players for each row execute function public.keep_owner();
create trigger exercises_keep_owner before update on public.exercises for each row execute function public.keep_owner();
create trigger gym_exercises_keep_owner before update on public.gym_exercises for each row execute function public.keep_owner();
create trigger notices_keep_owner before update on public.notices for each row execute function public.keep_owner();
create trigger fitness_tests_keep_owner before update on public.fitness_tests for each row execute function public.keep_owner();

-- --------------------------------------------------------- club: RPCs --
create function public.create_club(p_name text) returns public.clubs
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  c public.clubs;
begin
  if me is null then raise exception 'Tenés que entrar con tu cuenta.'; end if;
  if exists (select 1 from public.club_members where user_id = me) then
    raise exception 'Ya estás en un club. Salí de ese primero.';
  end if;
  insert into public.clubs (name, created_by) values (trim(p_name), me) returning * into c;
  insert into public.club_members (club_id, user_id, role) values (c.id, me, 'admin');
  return c;
end;
$$;

create function public.join_club(p_code text) returns public.clubs
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  c public.clubs;
begin
  if me is null then raise exception 'Tenés que entrar con tu cuenta.'; end if;
  select * into c from public.clubs where invite_code = upper(trim(p_code));
  if not found then raise exception 'Ese código no es de ningún club.'; end if;
  if exists (select 1 from public.club_members where user_id = me and club_id = c.id) then
    return c;
  end if;
  if exists (select 1 from public.club_members where user_id = me) then
    raise exception 'Ya estás en otro club. Salí de ese primero.';
  end if;
  insert into public.club_members (club_id, user_id, role) values (c.id, me, 'coach');
  return c;
end;
$$;

create function public.leave_club() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  cid uuid;
begin
  delete from public.club_members where user_id = me returning club_id into cid;
  if cid is null then return; end if;
  if not exists (select 1 from public.club_members where club_id = cid) then
    delete from public.clubs where id = cid;
  elsif not exists (select 1 from public.club_members where club_id = cid and role = 'admin') then
    update public.club_members set role = 'admin'
    where club_id = cid and user_id = (select user_id from public.club_members where club_id = cid order by joined_at limit 1);
  end if;
end;
$$;

create function public.remove_club_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_members where user_id = (select auth.uid()) and role = 'admin') then
    raise exception 'Solo quien administra el club puede sacar entrenadores.';
  end if;
  if p_user = (select auth.uid()) then raise exception 'Para irte, usá "Salir del club".'; end if;
  delete from public.club_members where user_id = p_user and club_id = public.my_club_id();
end;
$$;

create function public.renew_club_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text := public.new_club_code();
begin
  if not exists (select 1 from public.club_members where user_id = (select auth.uid()) and role = 'admin') then
    raise exception 'Solo quien administra el club puede cambiar el código.';
  end if;
  update public.clubs set invite_code = code where id = public.my_club_id();
  return code;
end;
$$;

create function public.rename_club(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_members where user_id = (select auth.uid()) and role = 'admin') then
    raise exception 'Solo quien administra el club puede cambiarle el nombre.';
  end if;
  update public.clubs set name = trim(p_name) where id = public.my_club_id();
end;
$$;

-- Mi club con sus entrenadores (nombre y rol).
create function public.club_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when c.id is null then null else jsonb_build_object(
    'id', c.id, 'name', c.name, 'invite_code', c.invite_code,
    'role', (select role from public.club_members where user_id = (select auth.uid())),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.role, 'joined_at', m.joined_at,
                                                   'full_name', coalesce(p.full_name, ''), 'avatar_url', p.avatar_url) order by m.joined_at), '[]')
      from public.club_members m left join public.profiles p on p.id = m.user_id where m.club_id = c.id
    )
  ) end
  from (select * from public.clubs where id = public.my_club_id()) c
  right join (select 1) one on true;
$$;

create policy "clubes: ver el mío" on public.clubs for select to authenticated using (id = (select public.my_club_id()));
create policy "club: ver compañeros" on public.club_members for select to authenticated using (club_id = (select public.my_club_id()));
create policy "perfil: ver compañeros de club" on public.profiles for select to authenticated using (id in (select public.teammates()));

-- ------------------------------------------- permisos de los compañeros --
drop policy "sesiones: leer propias" on public.sessions;
drop policy "sesiones: editar propias" on public.sessions;
drop policy "sesiones: borrar propias" on public.sessions;
create policy "sesiones: leer del club" on public.sessions for select to authenticated using (owner_id in (select public.teammates()));
create policy "sesiones: editar del club" on public.sessions for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "sesiones: borrar del club" on public.sessions for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "grupos: leer propios" on public.groups;
drop policy "grupos: editar propios" on public.groups;
drop policy "grupos: borrar propios" on public.groups;
create policy "grupos: leer del club" on public.groups for select to authenticated using (owner_id in (select public.teammates()));
create policy "grupos: editar del club" on public.groups for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "grupos: borrar del club" on public.groups for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "jugadores: leer propios" on public.players;
drop policy "jugadores: editar propios" on public.players;
drop policy "jugadores: borrar propios" on public.players;
create policy "jugadores: leer del club" on public.players for select to authenticated using (owner_id in (select public.teammates()));
create policy "jugadores: editar del club" on public.players for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "jugadores: borrar del club" on public.players for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "ejercicios: leer propios o públicos" on public.exercises;
drop policy "ejercicios: editar propios" on public.exercises;
drop policy "ejercicios: borrar propios" on public.exercises;
create policy "ejercicios: leer del club o públicos" on public.exercises for select to authenticated using (owner_id in (select public.teammates()) or is_public);
create policy "ejercicios: editar del club" on public.exercises for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "ejercicios: borrar del club" on public.exercises for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "gimnasio: leer propios" on public.gym_exercises;
drop policy "gimnasio: editar propios" on public.gym_exercises;
drop policy "gimnasio: borrar propios" on public.gym_exercises;
create policy "gimnasio: leer del club" on public.gym_exercises for select to authenticated using (owner_id in (select public.teammates()));
create policy "gimnasio: editar del club" on public.gym_exercises for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "gimnasio: borrar del club" on public.gym_exercises for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "avisos: leer propios" on public.notices;
drop policy "avisos: editar propios" on public.notices;
drop policy "avisos: borrar propios" on public.notices;
create policy "avisos: leer del club" on public.notices for select to authenticated using (owner_id in (select public.teammates()));
create policy "avisos: editar del club" on public.notices for update to authenticated using (owner_id in (select public.teammates())) with check (owner_id in (select public.teammates()));
create policy "avisos: borrar del club" on public.notices for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "tests: leer propios" on public.fitness_tests;
drop policy "tests: crear propios" on public.fitness_tests;
drop policy "tests: editar propios" on public.fitness_tests;
drop policy "tests: borrar propios" on public.fitness_tests;
create policy "tests: leer del club" on public.fitness_tests for select to authenticated using (owner_id in (select public.teammates()));
create policy "tests: crear para jugadores del club" on public.fitness_tests for insert to authenticated
  with check ((select auth.uid()) = owner_id and exists (select 1 from public.players p where p.id = player_id and p.owner_id in (select public.teammates())));
create policy "tests: editar del club" on public.fitness_tests for update to authenticated
  using (owner_id in (select public.teammates()))
  with check (exists (select 1 from public.players p where p.id = player_id and p.owner_id in (select public.teammates())));
create policy "tests: borrar del club" on public.fitness_tests for delete to authenticated using (owner_id in (select public.teammates()));

drop policy "registros: el entrenador ve los de sus jugadores" on public.workout_logs;
drop policy "registros: el entrenador carga" on public.workout_logs;
drop policy "registros: el entrenador edita" on public.workout_logs;
drop policy "registros: el entrenador borra" on public.workout_logs;
create policy "registros: ver los del club" on public.workout_logs for select to authenticated using (owner_id in (select public.teammates()));
create policy "registros: cargar del club" on public.workout_logs for insert to authenticated
  with check (player_id in (select id from public.players where owner_id in (select public.teammates())));
create policy "registros: editar del club" on public.workout_logs for update to authenticated
  using (owner_id in (select public.teammates()))
  with check (player_id in (select id from public.players where owner_id in (select public.teammates())));
create policy "registros: borrar del club" on public.workout_logs for delete to authenticated using (owner_id in (select public.teammates()));

-- El registro queda del entrenador del jugador; la sesión puede ser de cualquiera de su club.
create or replace function public.fill_log_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach uuid;
  host uuid;
begin
  select owner_id into coach from public.players where id = new.player_id;
  select owner_id into host from public.sessions where id = new.session_id;
  if coach is null or host is null or not public.same_club(coach, host) then
    raise exception 'Entrenamiento o jugador inválido.';
  end if;
  new.owner_id := coach;
  if (select auth.uid()) is null or not public.same_club((select auth.uid()), coach) then
    new.source := 'player';
  elsif tg_op = 'UPDATE' then
    new.source := old.source;
  else
    new.source := 'coach';
  end if;
  return new;
end;
$$;

-- Al borrar un grupo o un jugador se limpian las referencias en todo el club.
create or replace function public.forget_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set group_ids = array_remove(group_ids, old.id) where old.id = any (group_ids);
  update public.sessions set group_ids = array_remove(group_ids, old.id) where old.id = any (group_ids);
  delete from public.notices where group_ids = array[old.id];
  update public.notices set group_ids = array_remove(group_ids, old.id) where old.id = any (group_ids);
  return old;
end;
$$;
create or replace function public.forget_player() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.sessions set player_ids = array_remove(player_ids, old.id) where old.id = any (player_ids);
  return old;
end;
$$;

create or replace function public.renew_access_token(p_player uuid) returns public.players
language plpgsql security invoker set search_path = '' as $$
declare
  r public.players;
begin
  update public.players set access_token = replace(gen_random_uuid()::text, '-', '')
  where id = p_player and owner_id in (select public.teammates())
  returning * into r;
  if not found then
    raise exception 'Jugador no encontrado.';
  end if;
  return r;
end;
$$;

-- El link del jugador muestra lo que le arma cualquier entrenador de su club.
create or replace function public.player_portal(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pl public.players;
  owners uuid[];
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
  owners := array(select public.club_owners(pl.owner_id));

  with s as (
    select * from public.sessions
    where owner_id = any (owners) and (pl.id = any (player_ids) or group_ids && pl.group_ids)
  ),
  ex_ids as (select distinct (jsonb_array_elements(items) ->> 'exerciseId') as id from s),
  gym_ids as (select distinct (jsonb_array_elements(gym) ->> 'exerciseId') as id from s)
  select jsonb_build_object(
    'player', jsonb_build_object('id', pl.id, 'owner_id', pl.owner_id, 'name', pl.name, 'position', pl.position, 'group_ids', pl.group_ids,
                                 'status', pl.status, 'status_note', pl.status_note, 'status_since', pl.status_since,
                                 'created_at', pl.created_at, 'updated_at', pl.updated_at),
    'coach', (select jsonb_build_object('full_name', p.full_name,
                                        'club', coalesce((select c.name from public.clubs c join public.club_members m on m.club_id = c.id where m.user_id = pl.owner_id), p.club))
              from public.profiles p where p.id = pl.owner_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'color', g.color)) from public.groups g where g.id = any (pl.group_ids)), '[]'),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'player_ids' - 'group_ids') from s), '[]'),
    'logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l where l.player_id = pl.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(e)) from public.exercises e where e.owner_id = any (owners) and e.id::text in (select id from ex_ids)), '[]'),
    'gym_exercises', coalesce((select jsonb_agg(to_jsonb(g)) from public.gym_exercises g where g.owner_id = any (owners) and g.id::text in (select id from gym_ids)), '[]'),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) - 'group_ids' order by n.created_at desc) from public.notices n
                         where n.owner_id = any (owners) and n.created_at > now() - interval '30 days'
                           and ((n.group_ids = '{}' and n.owner_id = pl.owner_id) or n.group_ids && pl.group_ids)), '[]'),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'player_id', t.player_id, 'date', t.date, 'test', t.test, 'value', t.value, 'created_at', t.created_at) order by t.date)
                       from public.fitness_tests t where t.player_id = pl.id), '[]')
  ) into res;
  return res;
end;
$$;

-- -------------------------------------------------------------- grants --
revoke execute on function public.my_club_id() from public, anon;
grant execute on function public.my_club_id() to authenticated;
revoke execute on function public.teammates() from public, anon;
grant execute on function public.teammates() to authenticated;
revoke execute on function public.same_club(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.club_owners(uuid) from public, anon, authenticated;
revoke execute on function public.new_club_code() from public, anon, authenticated;
revoke execute on function public.keep_owner() from public, anon, authenticated;
revoke execute on function public.fill_log_owner() from public, anon, authenticated;
revoke execute on function public.forget_group() from public, anon, authenticated;
revoke execute on function public.forget_player() from public, anon, authenticated;
revoke execute on function public.player_portal(text) from public;
grant execute on function public.player_portal(text) to anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['create_club(text)', 'join_club(text)', 'leave_club()', 'remove_club_member(uuid)', 'renew_club_code()', 'rename_club(text)', 'club_overview()']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ===== 20261226000000_estetica_club.sql =====
-- Estética del club: color y escudo (imagen chica en data URL), para que la app y el link del jugador se vean con su identidad.
alter table public.clubs
  add column color text not null default '' check (color = '' or color ~ '^#[0-9a-fA-F]{6}$'),
  add column logo text not null default '' check (logo = '' or (logo like 'data:image/%' and char_length(logo) <= 150000));

drop function public.rename_club(text);
create function public.update_club(p_name text, p_color text, p_logo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_members where user_id = (select auth.uid()) and role = 'admin') then
    raise exception 'Solo quien administra el club puede cambiar su nombre y su estética.';
  end if;
  update public.clubs set name = trim(p_name), color = coalesce(p_color, ''), logo = coalesce(p_logo, '') where id = public.my_club_id();
end;
$$;
revoke execute on function public.update_club(text, text, text) from public, anon;
grant execute on function public.update_club(text, text, text) to authenticated;

create or replace function public.club_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when c.id is null then null else jsonb_build_object(
    'id', c.id, 'name', c.name, 'invite_code', c.invite_code, 'color', c.color, 'logo', c.logo,
    'role', (select role from public.club_members where user_id = (select auth.uid())),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.role, 'joined_at', m.joined_at,
                                                   'full_name', coalesce(p.full_name, ''), 'avatar_url', p.avatar_url) order by m.joined_at), '[]')
      from public.club_members m left join public.profiles p on p.id = m.user_id where m.club_id = c.id
    )
  ) end
  from (select * from public.clubs where id = public.my_club_id()) c
  right join (select 1) one on true;
$$;

-- El link del jugador también se ve con los colores y el escudo de su club.
create or replace function public.club_brand(coach uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name, 'color', c.color, 'logo', c.logo)
  from public.clubs c join public.club_members m on m.club_id = c.id where m.user_id = coach;
$$;
revoke execute on function public.club_brand(uuid) from public, anon, authenticated;

create or replace function public.player_portal(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pl public.players;
  owners uuid[];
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
  owners := array(select public.club_owners(pl.owner_id));

  with s as (
    select * from public.sessions
    where owner_id = any (owners) and (pl.id = any (player_ids) or group_ids && pl.group_ids)
  ),
  ex_ids as (select distinct (jsonb_array_elements(items) ->> 'exerciseId') as id from s),
  gym_ids as (select distinct (jsonb_array_elements(gym) ->> 'exerciseId') as id from s)
  select jsonb_build_object(
    'player', jsonb_build_object('id', pl.id, 'owner_id', pl.owner_id, 'name', pl.name, 'position', pl.position, 'group_ids', pl.group_ids,
                                 'status', pl.status, 'status_note', pl.status_note, 'status_since', pl.status_since,
                                 'created_at', pl.created_at, 'updated_at', pl.updated_at),
    'brand', public.club_brand(pl.owner_id),
    'coach', (select jsonb_build_object('full_name', p.full_name,
                                        'club', coalesce((select c.name from public.clubs c join public.club_members m on m.club_id = c.id where m.user_id = pl.owner_id), p.club))
              from public.profiles p where p.id = pl.owner_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'color', g.color)) from public.groups g where g.id = any (pl.group_ids)), '[]'),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'player_ids' - 'group_ids') from s), '[]'),
    'logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l where l.player_id = pl.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(e)) from public.exercises e where e.owner_id = any (owners) and e.id::text in (select id from ex_ids)), '[]'),
    'gym_exercises', coalesce((select jsonb_agg(to_jsonb(g)) from public.gym_exercises g where g.owner_id = any (owners) and g.id::text in (select id from gym_ids)), '[]'),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) - 'group_ids' order by n.created_at desc) from public.notices n
                         where n.owner_id = any (owners) and n.created_at > now() - interval '30 days'
                           and ((n.group_ids = '{}' and n.owner_id = pl.owner_id) or n.group_ids && pl.group_ids)), '[]'),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'player_id', t.player_id, 'date', t.date, 'test', t.test, 'value', t.value, 'created_at', t.created_at) order by t.date)
                       from public.fitness_tests t where t.player_id = pl.id), '[]')
  ) into res;
  return res;
end;
$$;

-- ===== 20261227000000_microciclos.sql =====
-- Tipo de semana (microciclo) de cada grupo: { "2026-12-14": "choque", ... }.
-- La clave es el lunes de la semana.
alter table public.groups
  add column cycle jsonb not null default '{}'::jsonb
  check (jsonb_typeof(cycle) = 'object');

-- El link del jugador también muestra qué tipo de semana es.
create or replace function public.player_portal(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pl public.players;
  owners uuid[];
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
  owners := array(select public.club_owners(pl.owner_id));

  with s as (
    select * from public.sessions
    where owner_id = any (owners) and (pl.id = any (player_ids) or group_ids && pl.group_ids)
  ),
  ex_ids as (select distinct (jsonb_array_elements(items) ->> 'exerciseId') as id from s),
  gym_ids as (select distinct (jsonb_array_elements(gym) ->> 'exerciseId') as id from s)
  select jsonb_build_object(
    'player', jsonb_build_object('id', pl.id, 'owner_id', pl.owner_id, 'name', pl.name, 'position', pl.position, 'group_ids', pl.group_ids,
                                 'status', pl.status, 'status_note', pl.status_note, 'status_since', pl.status_since,
                                 'created_at', pl.created_at, 'updated_at', pl.updated_at),
    'brand', public.club_brand(pl.owner_id),
    'coach', (select jsonb_build_object('full_name', p.full_name,
                                        'club', coalesce((select c.name from public.clubs c join public.club_members m on m.club_id = c.id where m.user_id = pl.owner_id), p.club))
              from public.profiles p where p.id = pl.owner_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'color', g.color, 'cycle', g.cycle)) from public.groups g where g.id = any (pl.group_ids)), '[]'),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'player_ids' - 'group_ids') from s), '[]'),
    'logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l where l.player_id = pl.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(e)) from public.exercises e where e.owner_id = any (owners) and e.id::text in (select id from ex_ids)), '[]'),
    'gym_exercises', coalesce((select jsonb_agg(to_jsonb(g)) from public.gym_exercises g where g.owner_id = any (owners) and g.id::text in (select id from gym_ids)), '[]'),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) - 'group_ids' order by n.created_at desc) from public.notices n
                         where n.owner_id = any (owners) and n.created_at > now() - interval '30 days'
                           and ((n.group_ids = '{}' and n.owner_id = pl.owner_id) or n.group_ids && pl.group_ids)), '[]'),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'player_id', t.player_id, 'date', t.date, 'test', t.test, 'value', t.value, 'created_at', t.created_at) order by t.date)
                       from public.fitness_tests t where t.player_id = pl.id), '[]')
  ) into res;
  return res;
end;
$$;

-- ===== 20261228000000_area_entrenador.sql =====
-- Área de cada entrenador en el club: cancha, gimnasio o ambos. La elige quien administra.
-- El entrenador de gimnasio ve lo de gimnasio; el de cancha, lo de cancha; el mixto, todo.
alter table public.club_members
  add column area text not null default 'both' check (area in ('both', 'field', 'gym'));

create function public.set_member_area(p_user uuid, p_area text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_members where user_id = (select auth.uid()) and role = 'admin') then
    raise exception 'Solo quien administra el club puede elegir el área de cada entrenador.';
  end if;
  if p_area not in ('both', 'field', 'gym') then
    raise exception 'Área no válida.';
  end if;
  update public.club_members set area = p_area where user_id = p_user and club_id = public.my_club_id();
end;
$$;
revoke execute on function public.set_member_area(uuid, text) from public, anon;
grant execute on function public.set_member_area(uuid, text) to authenticated;

create or replace function public.club_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when c.id is null then null else jsonb_build_object(
    'id', c.id, 'name', c.name, 'invite_code', c.invite_code, 'color', c.color, 'logo', c.logo,
    'role', (select role from public.club_members where user_id = (select auth.uid())),
    'area', (select area from public.club_members where user_id = (select auth.uid())),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.role, 'area', m.area, 'joined_at', m.joined_at,
                                                   'full_name', coalesce(p.full_name, ''), 'avatar_url', p.avatar_url) order by m.joined_at), '[]')
      from public.club_members m left join public.profiles p on p.id = m.user_id where m.club_id = c.id
    )
  ) end
  from (select * from public.clubs where id = public.my_club_id()) c
  right join (select 1) one on true;
$$;

-- ===== 20261229000000_horarios_jugador.sql =====
-- Horarios fijos de un jugador suelto (entrena individual, vuelve de una lesión):
-- [{ "day": 1-7 (lunes = 1), "time": "18:00", "kind": "field" | "gym" | "both" }], igual que los de grupo.
alter table public.players
  add column schedule jsonb not null default '[]'::jsonb
  check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 21);

-- ===== 20261230000000_area_perfil.sql =====
-- Qué entrena el entrenador por su cuenta (fuera de un club): cancha, gimnasio o ambos.
-- En un club manda el área que le pone el administrador.
alter table public.profiles
  add column if not exists area text not null default 'both' check (area in ('both', 'field', 'gym'));

-- ===== 20261231000000_motivo_falta.sql =====
-- Por qué faltó un jugador: lesión, enfermedad, colegio o trabajo, viaje, avisó, sin aviso.
alter table public.workout_logs
  add column if not exists absence text not null default ''
  check (absence in ('', 'injured', 'sick', 'study', 'travel', 'notice', 'noshow'));

update public.workout_logs set absence = 'injured' where injured and absence = '';
