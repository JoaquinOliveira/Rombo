-- Mientras no se cobre, la cuenta gratis tiene el mismo tope que la de Entrenador.
create or replace function public.plan_caps(p_plan text, out max_groups int, out max_players int)
language sql immutable set search_path = '' as $$
  select case p_plan when 'free' then 5 when 'coach' then 5 else null end,
         case p_plan when 'free' then 150 when 'coach' then 150 else null end;
$$;
