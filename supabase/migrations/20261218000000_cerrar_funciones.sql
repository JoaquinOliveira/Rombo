-- Funciones que solo usan los triggers: nadie las puede llamar desde la API.
revoke execute on function public.fill_log_owner() from public, anon, authenticated;
revoke execute on function public.forget_group() from public, anon, authenticated;
revoke execute on function public.forget_player() from public, anon, authenticated;
revoke execute on function public.protect_plan() from public, anon, authenticated;
revoke execute on function public.protect_link() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.renew_invite_code(uuid) from public, anon;
grant execute on function public.renew_invite_code(uuid) to authenticated;
