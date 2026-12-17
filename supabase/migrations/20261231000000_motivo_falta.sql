-- Por qué faltó un jugador: lesión, enfermedad, colegio o trabajo, viaje, avisó, sin aviso.
alter table public.workout_logs
  add column if not exists absence text not null default ''
  check (absence in ('', 'injured', 'sick', 'study', 'travel', 'notice', 'noshow'));

update public.workout_logs set absence = 'injured' where injured and absence = '';
