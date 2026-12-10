-- =====================================================================
-- Hardening after Supabase's security advisor (run after 0001_init.sql).
-- =====================================================================

-- The RLS helper functions don't need to be callable over the API
-- (/rest/v1/rpc/is_staff). Move them to a schema the API doesn't expose.
-- RLS policies point at the function itself, not its name, so they keep working.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

alter function public.is_staff() set schema private;
alter function public.is_super_admin() set schema private;

revoke all on function private.is_staff(), private.is_super_admin() from public, anon;
grant execute on function private.is_staff(), private.is_super_admin() to authenticated;

-- Pin search_path so the trigger can't be tricked into calling a look-alike function.
alter function public.touch_updated_at() set search_path = '';
