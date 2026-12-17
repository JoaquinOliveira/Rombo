-- Horarios fijos de un jugador suelto (entrena individual, vuelve de una lesión):
-- [{ "day": 1-7 (lunes = 1), "time": "18:00", "kind": "field" | "gym" | "both" }], igual que los de grupo.
alter table public.players
  add column schedule jsonb not null default '[]'::jsonb
  check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 21);
