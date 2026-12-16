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
