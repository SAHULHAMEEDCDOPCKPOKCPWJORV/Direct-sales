-- =====================================================================
-- Server access gate: lets the app run with the anon/publishable key.
-- Every table policy requires the request header x-app-secret to equal the
-- value below. The Next.js server sends it from the server-only env var
-- APP_DB_SECRET; the browser never has it, so the anon key alone can read
-- or write nothing. Replace __APP_DB_SECRET__ with the same long random
-- value as APP_DB_SECRET before running. Never commit the real value.
-- =====================================================================
create or replace function private.app_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json->>'x-app-secret', '') = '__APP_DB_SECRET__'
$$;
grant execute on function private.app_ok() to anon, authenticated, service_role;
do $$
declare t text;
begin
  foreach t in array array['employees','customers','leads','opportunities','lead_follow_ups','activity_log','channel_partners','module_records'] loop
    execute format('create policy app_server_access on public.%I for all to anon, authenticated using (private.app_ok()) with check (private.app_ok())', t);
  end loop;
end $$;
grant execute on function public.convert_lead(uuid,text,text,text,text) to anon, authenticated;
