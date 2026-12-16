-- Lo que hizo cada jugador en cada ejercicio de gimnasio: series y repeticiones reales
-- (clave: uid del ítem de la rutina). Los kilos siguen en "loads".
alter table public.workout_logs add column work jsonb not null default '{}';
