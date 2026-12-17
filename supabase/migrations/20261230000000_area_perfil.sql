-- Qué entrena el entrenador por su cuenta (fuera de un club): cancha, gimnasio o ambos.
-- En un club manda el área que le pone el administrador.
alter table public.profiles
  add column if not exists area text not null default 'both' check (area in ('both', 'field', 'gym'));
