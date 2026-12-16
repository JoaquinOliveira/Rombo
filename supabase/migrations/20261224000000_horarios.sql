-- Horarios fijos de cada grupo: [{ "day": 1-7 (lunes = 1), "time": "18:00", "kind": "field" | "gym" | "both" }].
alter table public.groups
  add column schedule jsonb not null default '[]'::jsonb
  check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 21);
