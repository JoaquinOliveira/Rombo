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
