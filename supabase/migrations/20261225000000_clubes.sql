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
