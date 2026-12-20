-- VJTI Student Activities Calendar — collaborations between verticals / sub-clubs.
-- An event keeps one LEAD vertical (+ optional lead sub-club): it owns the event, gives it its
-- colour, and only the lead vertical (or admin) can edit/delete it. Any number of other
-- sub-clubs (from any vertical) or whole verticals can be listed as collaborators.
-- Safe to run on a project that already has 0001–0003 applied.

alter table public.events
  add column if not exists collab_vertical_ids text[] not null default '{}',
  add column if not exists collab_sub_club_ids uuid[] not null default '{}';

create index if not exists events_collab_verticals_idx on public.events using gin (collab_vertical_ids);

-- Validates and normalises the collaborator lists of an event payload.
-- Returns {"verticals": [...], "clubs": [...]} or raises a friendly P0001 error.
create or replace function private.collab_values(p jsonb, p_lead_vertical text, p_lead_club uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_verts text[];
  v_clubs uuid[];
begin
  if p ? 'collab_vertical_ids' and jsonb_typeof(p -> 'collab_vertical_ids') not in ('array', 'null') then
    raise exception using message = 'Collaborating verticals must be a list.', errcode = 'P0001';
  end if;
  if p ? 'collab_sub_club_ids' and jsonb_typeof(p -> 'collab_sub_club_ids') not in ('array', 'null') then
    raise exception using message = 'Collaborating sub-clubs must be a list.', errcode = 'P0001';
  end if;

  select coalesce(array_agg(distinct x order by x), '{}') into v_verts
  from jsonb_array_elements_text(coalesce(nullif(p -> 'collab_vertical_ids', 'null'::jsonb), '[]'::jsonb)) as x
  where x <> p_lead_vertical;

  select coalesce(array_agg(distinct x::uuid order by x::uuid), '{}') into v_clubs
  from jsonb_array_elements_text(coalesce(nullif(p -> 'collab_sub_club_ids', 'null'::jsonb), '[]'::jsonb)) as x
  where p_lead_club is null or x::uuid <> p_lead_club;

  if cardinality(v_verts) + cardinality(v_clubs) > 20 then
    raise exception using message = 'Too many collaborators (max 20).', errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(v_verts) x where not exists (select 1 from public.verticals v where v.id = x)) then
    raise exception using message = 'Unknown collaborating vertical.', errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(v_clubs) x where not exists (select 1 from public.sub_clubs c where c.id = x)) then
    raise exception using message = 'Unknown collaborating sub-club.', errcode = 'P0001';
  end if;

  return jsonb_build_object('verticals', to_jsonb(v_verts), 'clubs', to_jsonb(v_clubs));
end $$;

create or replace function private.jtext_array(j jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(j, '[]'::jsonb)) x
$$;

create or replace function public.create_event(p_passcode text, p_event jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role text := private.authenticate(p_passcode);
  v      jsonb;
  c      jsonb;
  v_new  public.events;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  begin
    v := private.event_values(v_role, p_event);
    c := private.collab_values(p_event, v->>'vertical_id', (v->>'sub_club_id')::uuid);
    insert into public.events (title, vertical_id, sub_club_id, start_date, end_date, start_time,
        end_time, venue, organiser_name, organiser_contact, faculty_in_charge, status,
        description, link, updated_by_vertical, collab_vertical_ids, collab_sub_club_ids)
    values (v->>'title', v->>'vertical_id', (v->>'sub_club_id')::uuid, (v->>'start_date')::date,
        (v->>'end_date')::date, (v->>'start_time')::time, (v->>'end_time')::time, v->>'venue',
        v->>'organiser_name', v->>'organiser_contact', v->>'faculty_in_charge',
        (v->>'status')::public.event_status, v->>'description', v->>'link', v_role,
        private.jtext_array(c->'verticals'), private.jtext_array(c->'clubs')::uuid[])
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
  c      jsonb;
  v_old  public.events;
  v_new  public.events;
begin
  if left(v_role, 1) = '!' then return private.auth_error(v_role); end if;
  select * into v_old from public.events where id = p_id for update;
  if not found then return private.err('That event no longer exists.'); end if;
  if v_role <> 'admin' and v_old.vertical_id <> v_role then
    return private.err('Only the lead vertical can edit this event.');
  end if;
  begin
    v := private.event_values(v_role, p_event || jsonb_build_object(
           'vertical_id', coalesce(private.t(p_event, 'vertical_id'), v_old.vertical_id)));
    -- Omitting the collaborator keys keeps the existing lists (older clients).
    c := private.collab_values(
           p_event
             || case when p_event ? 'collab_vertical_ids' then '{}'::jsonb
                     else jsonb_build_object('collab_vertical_ids', to_jsonb(v_old.collab_vertical_ids)) end
             || case when p_event ? 'collab_sub_club_ids' then '{}'::jsonb
                     else jsonb_build_object('collab_sub_club_ids', to_jsonb(v_old.collab_sub_club_ids)) end,
           v->>'vertical_id', (v->>'sub_club_id')::uuid);
    update public.events set
      title = v->>'title', vertical_id = v->>'vertical_id', sub_club_id = (v->>'sub_club_id')::uuid,
      start_date = (v->>'start_date')::date, end_date = (v->>'end_date')::date,
      start_time = (v->>'start_time')::time, end_time = (v->>'end_time')::time,
      venue = v->>'venue', organiser_name = v->>'organiser_name',
      organiser_contact = v->>'organiser_contact', faculty_in_charge = v->>'faculty_in_charge',
      status = (v->>'status')::public.event_status, description = v->>'description',
      link = v->>'link', updated_at = now(), updated_by_vertical = v_role,
      collab_vertical_ids = private.jtext_array(c->'verticals'),
      collab_sub_club_ids = private.jtext_array(c->'clubs')::uuid[]
    where id = p_id
    returning * into v_new;
  exception when others then
    return private.friendly(sqlstate, sqlerrm);
  end;
  perform private.audit(v_role, 'update', 'events', p_id::text, to_jsonb(v_old), to_jsonb(v_new));
  return private.ok(to_jsonb(v_new));
end $$;

revoke all on function private.collab_values(jsonb, text, uuid), private.jtext_array(jsonb) from public;
