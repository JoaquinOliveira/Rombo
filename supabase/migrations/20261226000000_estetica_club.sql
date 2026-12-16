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
