-- VJTI Student Activities Calendar — schema, RLS and grants.
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run once on a fresh project.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Private schema: never exposed through the API (not in "Exposed schemas").
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema private from anon, authenticated';
  end if;
end $$;

create table private.passcodes (
  role        text primary key,            -- 'admin' or a vertical id
  hash        text not null,               -- bcrypt via pgcrypto crypt()
  updated_at  timestamptz not null default now()
);

create table private.auth_failures (
  id          bigint generated always as identity primary key,
  client_key  text not null,
  at          timestamptz not null default now()
);
create index on private.auth_failures (client_key, at);

-- ---------------------------------------------------------------------------
-- Public tables (read-only to anon via RLS select policies).
-- ---------------------------------------------------------------------------
create table public.verticals (
  id     text primary key check (id ~ '^[a-z][a-z0-9_]*$' and id <> 'admin'),
  name   text not null,
  color  text not null,                     -- hex, used together with icon + name
  icon   text not null,                     -- icon key understood by the frontend
  sort   int  not null default 0
);

create table public.sub_clubs (
  id           uuid primary key default gen_random_uuid(),
  vertical_id  text not null references public.verticals(id) on update cascade,
  name         text not null check (length(name) between 1 and 120),
  short_name   text check (short_name is null or length(short_name) between 1 and 24),
  sort         int  not null default 0,
  active       boolean not null default true,
  unique (vertical_id, name)
);

create type public.event_status as enum ('tentative', 'confirmed', 'cancelled');

create table public.events (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null check (length(btrim(title)) between 1 and 160),
  vertical_id          text not null references public.verticals(id) on update cascade,
  sub_club_id          uuid references public.sub_clubs(id) on delete set null,
  start_date           date not null,
  end_date             date not null,
  start_time           time,
  end_time             time,
  venue                text check (venue is null or length(venue) <= 160),
  organiser_name       text check (organiser_name is null or length(organiser_name) <= 120),
  organiser_contact    text check (organiser_contact is null or length(organiser_contact) <= 160),
  faculty_in_charge    text check (faculty_in_charge is null or length(faculty_in_charge) <= 120),
  status               public.event_status not null default 'tentative',
  description          text check (description is null or length(description) <= 4000),
  link                 text check (link is null or link ~* '^https?://'),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  updated_by_vertical  text not null,
  constraint events_dates_ok check (end_date >= start_date),
  constraint events_times_ok check (
    start_time is null or end_time is null or end_date > start_date or end_time >= start_time)
);
create index on public.events (start_date, end_date);
create index on public.events (vertical_id);

create table public.blackouts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(btrim(title)) between 1 and 120),
  kind        text not null default 'exam' check (kind in ('exam', 'holiday', 'other')),
  start_date  date not null,
  end_date    date not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint blackouts_dates_ok check (end_date >= start_date)
);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor      text not null,                 -- 'admin' or vertical id
  action     text not null,                 -- create / update / delete / set_passcode / ...
  entity     text not null,                 -- events / blackouts / sub_clubs / passcodes
  entity_id  text,
  before     jsonb,
  after      jsonb,
  at         timestamptz not null default now()
);
create index on public.audit_log (at desc);

-- ---------------------------------------------------------------------------
-- RLS + grants: anon/authenticated may SELECT the calendar tables, nothing else.
-- audit_log has RLS with no policy at all → only readable through get_audit_log().
-- ---------------------------------------------------------------------------
alter table public.verticals enable row level security;
alter table public.sub_clubs enable row level security;
alter table public.events    enable row level security;
alter table public.blackouts enable row level security;
alter table public.audit_log enable row level security;
alter table private.passcodes     enable row level security;
alter table private.auth_failures enable row level security;

create policy "public read" on public.verticals for select using (true);
create policy "public read" on public.sub_clubs for select using (true);
create policy "public read" on public.events    for select using (true);
create policy "public read" on public.blackouts for select using (true);

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'revoke all on all sequences in schema public from anon, authenticated';
    execute 'grant select on public.verticals, public.sub_clubs, public.events, public.blackouts to anon, authenticated';
    -- New tables created later must not silently become writable.
    execute 'alter default privileges in schema public revoke all on tables from anon, authenticated';
    execute 'alter default privileges in schema public revoke execute on functions from anon, authenticated, public';
  end if;
end $$;

-- Realtime (live updates across devices). Ignored when the publication doesn't exist.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.events, public.blackouts, public.sub_clubs;
  end if;
end $$;
