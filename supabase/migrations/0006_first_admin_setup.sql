-- =====================================================================
-- One-time first Super Admin setup.
-- The /setup page calls these through the server (x-app-secret gate).
-- setup_first_admin only works while no sign-in account exists at all;
-- after the first account is created it refuses every call.
-- =====================================================================
create or replace function public.needs_first_admin()
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.app_ok() then return false; end if;
  return not exists (select 1 from auth.users);
end $$;

create or replace function public.setup_first_admin(p_name text, p_email text, p_password text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_name  text := trim(p_name);
  v_uid   uuid := gen_random_uuid();
begin
  if not private.app_ok() then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('swelect_first_admin'));
  if exists (select 1 from auth.users) then
    raise exception 'setup already completed';
  end if;
  if v_name is null or length(v_name) < 2 then raise exception 'name required'; end if;
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'valid email required'; end if;
  if p_password is null or length(p_password) < 8 then raise exception 'password must be at least 8 characters'; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
          extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', v_name),
          now(), now(), '', '', '', '');

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  insert into public.employees (full_name, email, designation, role, role_code, status)
  values (v_name, v_email, 'Super Admin', 'Administrator', 'SUPER_ADMIN', 'Active')
  on conflict (email) do update
    set full_name = excluded.full_name, role = 'Administrator', role_code = 'SUPER_ADMIN', status = 'Active';

  return v_uid;
end $$;

grant execute on function public.needs_first_admin() to anon, authenticated;
grant execute on function public.setup_first_admin(text, text, text) to anon, authenticated;
