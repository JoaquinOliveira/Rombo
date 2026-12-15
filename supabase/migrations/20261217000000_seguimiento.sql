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
