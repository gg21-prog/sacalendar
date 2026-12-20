-- VJTI Student Activities Calendar — write path.
-- Every write goes through one of these SECURITY DEFINER functions. Each one takes the
-- passcode, checks it against the bcrypt hashes in private.passcodes, and only then writes.
-- They return jsonb {ok, error?, data?} instead of raising, so that failed passcode attempts
-- are committed to private.auth_failures (a raised error would roll that row back).

-- ---------------------------------------------------------------------------
-- Helpers (private schema, not callable through the API)
-- ---------------------------------------------------------------------------
create or replace function private.ok(p_data jsonb default null) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', true, 'data', p_data)
$$;

create or replace function private.err(p_msg text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', p_msg)
$$;

-- Best-effort client identifier for rate limiting (PostgREST exposes request headers).
create or replace function private.client_key() returns text
language plpgsql stable set search_path = '' as $$
declare
  h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  return coalesce(
    nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''),
    nullif(h ->> 'cf-connecting-ip', ''),
    nullif(h ->> 'x-real-ip', ''),
    'unknown');
end $$;

-- Returns the role ('admin' or a vertical id) for a passcode, '!locked' or '!invalid'.
create or replace function private.authenticate(p_passcode text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_key   text := private.client_key();
  v_fails int;
  v_role  text;
begin
  select count(*) into v_fails
  from private.auth_failures
  where client_key = v_key and at > now() - interval '15 minutes';

  if v_fails >= 8 then
    perform pg_sleep(1.5);
    return '!locked';
  end if;

  if p_passcode is not null and length(p_passcode) between 1 and 200 then
    select p.role into v_role
    from private.passcodes p
    where p.hash = extensions.crypt(p_passcode, p.hash)
    order by (p.role = 'admin') desc, p.role
    limit 1;
  end if;

  if v_role is null then
    insert into private.auth_failures (client_key) values (v_key);
    delete from private.auth_failures where at < now() - interval '1 day';
    perform pg_sleep(1.5);
    return '!invalid';
  end if;

  return v_role;
end $$;

create or replace function private.auth_error(p_role text) returns jsonb
language sql immutable set search_path = '' as $$
  select case p_role
    when '!locked' then private.err('Too many wrong passcodes. Try again in 15 minutes.')
    else private.err('Wrong passcode.')
  end
$$;

create or replace function private.audit(p_actor text, p_action text, p_entity text,
                                         p_entity_id text, p_before jsonb, p_after jsonb)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.audit_log (actor, action, entity, entity_id, before, after)
  values (p_actor, p_action, p_entity, p_entity_id, p_before, p_after)
$$;

-- Trim to NULL.
create or replace function private.t(p jsonb, k text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(p ->> k), '')
$$;

-- Bootstrap / break-glass: set a passcode directly from the SQL editor (postgres role).
-- Not exposed through the API.
create or replace function private.set_passcode_raw(p_role text, p_new text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_role <> 'admin' and not exists (select 1 from public.verticals where id = p_role) then
    raise exception 'Unknown role %', p_role;
  end if;
  if p_new is null or length(p_new) < 8 then
    raise exception 'Passcode must be at least 8 characters';
  end if;
  insert into private.passcodes (role, hash)
  values (p_role, extensions.crypt(p_new, extensions.gen_salt('bf', 10)))
  on conflict (role) do update set hash = excluded.hash, updated_at = now();
end $$;

-- Validates an event payload for a role and returns the normalised row values as jsonb,
-- or raises with a user-friendly message (callers catch it).
create or replace function private.event_values(p_role text, p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_vertical text := coalesce(private.t(p, 'vertical_id'), p_role);
  v_club     uuid := nullif(private.t(p, 'sub_club_id'), '')::uuid;
  v_status   text := coalesce(private.t(p, 'status'), 'tentative');
begin
  if p_role <> 'admin' and v_vertical <> p_role then
    raise exception using message = 'You can only add or edit events of your own vertical.', errcode = 'P0001';
  end if;
  if not exists (select 1 from public.verticals where id = v_vertical) then
    raise exception using message = 'Unknown vertical.', errcode = 'P0001';
  end if;
  if v_club is not null and not exists (
      select 1 from public.sub_clubs where id = v_club and vertical_id = v_vertical) then
    raise exception using message = 'That sub-club does not belong to this vertical.', errcode = 'P0001';
  end if;
  if private.t(p, 'title') is null then
    raise exception using message = 'Title is required.', errcode = 'P0001';
  end if;
  if private.t(p, 'start_date') is null then
    raise exception using message = 'Start date is required.', errcode = 'P0001';
  end if;
  if v_status not in ('tentative', 'confirmed', 'cancelled') then
    raise exception using message = 'Invalid status.', errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'title',             private.t(p, 'title'),
    'vertical_id',       v_vertical,
    'sub_club_id',       v_club,
    'start_date',        private.t(p, 'start_date')::date,
    'end_date',          coalesce(private.t(p, 'end_date'), private.t(p, 'start_date'))::date,
    'start_time',        private.t(p, 'start_time')::time,
    'end_time',          private.t(p, 'end_time')::time,
    'venue',             private.t(p, 'venue'),
    'organiser_name',    private.t(p, 'organiser_name'),
    'organiser_contact', private.t(p, 'organiser_contact'),
    'faculty_in_charge', private.t(p, 'faculty_in_charge'),
    'status',            v_status,
    'description',       private.t(p, 'description'),
    'link',              private.t(p, 'link'));
end $$;

-- Turns constraint violations into readable messages.
create or replace function private.friendly(p_state text, p_msg text) returns jsonb
language sql immutable set search_path = '' as $$
  select private.err(case
    when p_state = 'P0001' then p_msg
    when p_msg like '%events_dates_ok%' or p_msg like '%blackouts_dates_ok%' then 'End date must be on or after the start date.'
    when p_msg like '%events_times_ok%' then 'End time must be after the start time.'
    when p_msg like '%link_check%' then 'Link must start with http:// or https://.'
    when p_state = '22007' or p_state = '22008' then 'Invalid date or time.'
    when p_state = '22P02' then 'Invalid value: ' || p_msg
    when p_state = '23514' then 'A field is too long or invalid.'
    when p_state = '23505' then 'That name already exists.'
    else 'Could not save: ' || p_msg
  end)
$$;

-- ---------------------------------------------------------------------------
-- Public RPCs
-- ---------------------------------------------------------------------------

-- Check a passcode and report which role it unlocks.
create or replace function public.unlock(p_passcode text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  return private.ok(jsonb_build_object('role', v_role));
end $$;

create or replace function public.create_event(p_passcode text, p_event jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v      jsonb;
  v_new  public.events;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  begin
    v := private.event_values(v_role, p_event);
    insert into public.events (title, vertical_id, sub_club_id, start_date, end_date, start_time,
        end_time, venue, organiser_name, organiser_contact, faculty_in_charge, status,
        description, link, updated_by_vertical)
    values (v->>'title', v->>'vertical_id', (v->>'sub_club_id')::uuid, (v->>'start_date')::date,
        (v->>'end_date')::date, (v->>'start_time')::time, (v->>'end_time')::time, v->>'venue',
        v->>'organiser_name', v->>'organiser_contact', v->>'faculty_in_charge',
        (v->>'status')::public.event_status, v->>'description', v->>'link', v_role)
    returning * into v_new;
  exception when others then
    return private.friendly(sqlstate, sqlerrm);
  end;
  perform private.audit(v_role, 'create', 'events', v_new.id::text, null, to_jsonb(v_new));
  return private.ok(to_jsonb(v_new));
end $$;

create or replace function public.update_event(p_passcode text, p_id uuid, p_event jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v      jsonb;
  v_old  public.events;
  v_new  public.events;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  select * into v_old from public.events where id = p_id for update;
  if not found then return private.err('That event no longer exists.'); end if;
  if v_role <> 'admin' and v_old.vertical_id <> v_role then
    return private.err('You can only edit events of your own vertical.');
  end if;
  begin
    v := private.event_values(v_role, p_event || jsonb_build_object(
           'vertical_id', coalesce(private.t(p_event, 'vertical_id'), v_old.vertical_id)));
    update public.events set
      title = v->>'title', vertical_id = v->>'vertical_id', sub_club_id = (v->>'sub_club_id')::uuid,
      start_date = (v->>'start_date')::date, end_date = (v->>'end_date')::date,
      start_time = (v->>'start_time')::time, end_time = (v->>'end_time')::time,
      venue = v->>'venue', organiser_name = v->>'organiser_name',
      organiser_contact = v->>'organiser_contact', faculty_in_charge = v->>'faculty_in_charge',
      status = (v->>'status')::public.event_status, description = v->>'description',
      link = v->>'link', updated_at = now(), updated_by_vertical = v_role
    where id = p_id
    returning * into v_new;
  exception when others then
    return private.friendly(sqlstate, sqlerrm);
  end;
  perform private.audit(v_role, 'update', 'events', p_id::text, to_jsonb(v_old), to_jsonb(v_new));
  return private.ok(to_jsonb(v_new));
end $$;

create or replace function public.delete_event(p_passcode text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v_old  public.events;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  select * into v_old from public.events where id = p_id for update;
  if not found then return private.err('That event no longer exists.'); end if;
  if v_role <> 'admin' and v_old.vertical_id <> v_role then
    return private.err('You can only delete events of your own vertical.');
  end if;
  delete from public.events where id = p_id;
  perform private.audit(v_role, 'delete', 'events', p_id::text, to_jsonb(v_old), null);
  return private.ok(jsonb_build_object('id', p_id));
end $$;

-- ----- admin only ----------------------------------------------------------

create or replace function public.upsert_blackout(p_passcode text, p_blackout jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v_id   uuid;
  v_old  public.blackouts;
  v_new  public.blackouts;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  if v_role <> 'admin' then return private.err('Only the admin can manage blackouts.'); end if;
  begin
    v_id := private.t(p_blackout, 'id')::uuid;
    if v_id is null then
      insert into public.blackouts (title, kind, start_date, end_date)
      values (private.t(p_blackout, 'title'), coalesce(private.t(p_blackout, 'kind'), 'exam'),
              private.t(p_blackout, 'start_date')::date,
              coalesce(private.t(p_blackout, 'end_date'), private.t(p_blackout, 'start_date'))::date)
      returning * into v_new;
    else
      select * into v_old from public.blackouts where id = v_id for update;
      if not found then return private.err('That blackout no longer exists.'); end if;
      update public.blackouts set
        title = private.t(p_blackout, 'title'),
        kind = coalesce(private.t(p_blackout, 'kind'), 'exam'),
        start_date = private.t(p_blackout, 'start_date')::date,
        end_date = coalesce(private.t(p_blackout, 'end_date'), private.t(p_blackout, 'start_date'))::date,
        updated_at = now()
      where id = v_id returning * into v_new;
    end if;
  exception when others then
    return private.friendly(sqlstate, sqlerrm);
  end;
  perform private.audit(v_role, case when v_old.id is null then 'create' else 'update' end,
                        'blackouts', v_new.id::text, to_jsonb(v_old), to_jsonb(v_new));
  return private.ok(to_jsonb(v_new));
end $$;

create or replace function public.delete_blackout(p_passcode text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v_old  public.blackouts;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  if v_role <> 'admin' then return private.err('Only the admin can manage blackouts.'); end if;
  delete from public.blackouts where id = p_id returning * into v_old;
  if v_old.id is null then return private.err('That blackout no longer exists.'); end if;
  perform private.audit(v_role, 'delete', 'blackouts', p_id::text, to_jsonb(v_old), null);
  return private.ok(jsonb_build_object('id', p_id));
end $$;

create or replace function public.upsert_sub_club(p_passcode text, p_club jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v_id   uuid;
  v_old  public.sub_clubs;
  v_new  public.sub_clubs;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  if v_role <> 'admin' then return private.err('Only the admin can manage sub-clubs.'); end if;
  begin
    v_id := private.t(p_club, 'id')::uuid;
    if v_id is null then
      insert into public.sub_clubs (vertical_id, name, short_name, sort, active)
      values (private.t(p_club, 'vertical_id'), private.t(p_club, 'name'), private.t(p_club, 'short_name'),
              coalesce(private.t(p_club, 'sort')::int, 100), coalesce((p_club->>'active')::boolean, true))
      returning * into v_new;
    else
      select * into v_old from public.sub_clubs where id = v_id for update;
      if not found then return private.err('That sub-club no longer exists.'); end if;
      update public.sub_clubs set
        name = private.t(p_club, 'name'),
        short_name = private.t(p_club, 'short_name'),
        sort = coalesce(private.t(p_club, 'sort')::int, v_old.sort),
        active = coalesce((p_club->>'active')::boolean, v_old.active)
      where id = v_id returning * into v_new;
    end if;
  exception when others then
    return private.friendly(sqlstate, sqlerrm);
  end;
  perform private.audit(v_role, case when v_old.id is null then 'create' else 'update' end,
                        'sub_clubs', v_new.id::text, to_jsonb(v_old), to_jsonb(v_new));
  return private.ok(to_jsonb(v_new));
end $$;

create or replace function public.set_passcode(p_passcode text, p_role text, p_new text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  if v_role <> 'admin' then return private.err('Only the admin can change passcodes.'); end if;
  if p_role is null or (p_role <> 'admin' and not exists (select 1 from public.verticals where id = p_role)) then
    return private.err('Unknown vertical.');
  end if;
  if p_new is null or length(p_new) < 8 or length(p_new) > 200 then
    return private.err('New passcode must be 8–200 characters.');
  end if;
  -- Each passcode must identify exactly one role.
  if exists (select 1 from private.passcodes
             where role <> p_role and hash = extensions.crypt(p_new, hash)) then
    return private.err('That passcode is already used by another vertical. Pick a different one.');
  end if;
  perform private.set_passcode_raw(p_role, p_new);
  perform private.audit(v_role, 'set_passcode', 'passcodes', p_role, null, null);
  return private.ok(jsonb_build_object('role', p_role));
end $$;

create or replace function public.get_audit_log(p_passcode text, p_limit int default 300) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  if v_role <> 'admin' then return private.err('Only the admin can view history.'); end if;
  return private.ok(coalesce((
    select jsonb_agg(to_jsonb(a) order by a.at desc)
    from (select * from public.audit_log order by at desc
          limit greatest(1, least(coalesce(p_limit, 300), 2000))) a), '[]'::jsonb));
end $$;

-- Cheap read used by the keep-alive workflow.
create or replace function public.ping() returns text
language sql stable set search_path = '' as $$ select 'ok' $$;

-- ---------------------------------------------------------------------------
-- Function privileges: only the RPCs above are callable by the API roles.
-- ---------------------------------------------------------------------------
revoke all on all functions in schema private from public;
revoke execute on function public.unlock(text), public.create_event(text, jsonb),
  public.update_event(text, uuid, jsonb), public.delete_event(text, uuid),
  public.upsert_blackout(text, jsonb), public.delete_blackout(text, uuid),
  public.upsert_sub_club(text, jsonb), public.set_passcode(text, text, text),
  public.get_audit_log(text, int), public.ping() from public;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all functions in schema private from anon, authenticated';
    execute 'grant execute on function public.unlock(text), public.create_event(text, jsonb),
      public.update_event(text, uuid, jsonb), public.delete_event(text, uuid),
      public.upsert_blackout(text, jsonb), public.delete_blackout(text, uuid),
      public.upsert_sub_club(text, jsonb), public.set_passcode(text, text, text),
      public.get_audit_log(text, int), public.ping() to anon, authenticated';
  end if;
end $$;
