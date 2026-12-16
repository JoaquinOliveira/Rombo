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
