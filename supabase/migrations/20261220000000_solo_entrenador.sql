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
