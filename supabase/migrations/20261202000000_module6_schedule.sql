-- Module 6: schedule, courts and announcements.
--
-- A court cannot host two events at once: the exclusion constraint below makes
-- the database itself refuse the booking, so no client can talk its way past it.

create table public.courts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create unique index courts_name_key on public.courts (lower(name));

create table public.events (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads (id) on delete cascade,
  type text not null check (type in ('practice', 'match', 'tournament', 'other')),
  court_id uuid references public.courts (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint events_time_order check (ends_at > starts_at)
);

create index events_starts_at_idx on public.events (starts_at);
create index events_squad_idx on public.events (squad_id, starts_at);

create extension if not exists btree_gist with schema extensions;

alter table public.events
  add constraint events_court_no_overlap
  exclude using gist (
    court_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  );

-- A match can be scheduled as an event; the link lives on the match.
alter table public.matches
  add column event_id uuid references public.events (id) on delete set null;

-- Module 5 fills this in once practice plans exist.
alter table public.events
  add column practice_plan_id uuid;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  -- Null is an academy-wide announcement.
  squad_id uuid references public.squads (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create index announcements_created_idx on public.announcements (created_at desc);

alter table public.courts enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;

-- Everyone reads the courts; only the director defines them.
create policy courts_select_all on public.courts
  for select to authenticated
  using (true);

create policy courts_insert_director on public.courts
  for insert to authenticated
  with check (public.app_role() = 'director');

create policy courts_update_director on public.courts
  for update to authenticated
  using (public.app_role() = 'director')
  with check (public.app_role() = 'director');

create policy courts_delete_director on public.courts
  for delete to authenticated
  using (public.app_role() = 'director');

-- The director sees the whole calendar, a coach their squads, a player their squad.
create policy events_select_scoped on public.events
  for select to authenticated
  using (
    public.app_role() = 'director'
    or public.coaches_squad(squad_id)
    or squad_id = public.own_squad_id()
  );

create policy events_insert_director_or_coach on public.events
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and (public.app_role() = 'director' or public.coaches_squad(squad_id))
  );

create policy events_update_director_or_coach on public.events
  for update to authenticated
  using (public.app_role() = 'director' or public.coaches_squad(squad_id))
  with check (public.app_role() = 'director' or public.coaches_squad(squad_id));

create policy events_delete_director_or_coach on public.events
  for delete to authenticated
  using (public.app_role() = 'director' or public.coaches_squad(squad_id));

-- Academy-wide announcements are read by everyone; squad ones by that squad.
create policy announcements_select_scoped on public.announcements
  for select to authenticated
  using (
    squad_id is null
    or public.app_role() = 'director'
    or public.coaches_squad(squad_id)
    or squad_id = public.own_squad_id()
  );

create policy announcements_insert_scoped on public.announcements
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      (squad_id is null and public.app_role() = 'director')
      or (
        squad_id is not null
        and (public.app_role() = 'director' or public.coaches_squad(squad_id))
      )
    )
  );

create policy announcements_update_own_or_director on public.announcements
  for update to authenticated
  using (author_id = auth.uid() or public.app_role() = 'director')
  with check (author_id = auth.uid() or public.app_role() = 'director');

create policy announcements_delete_own_or_director on public.announcements
  for delete to authenticated
  using (author_id = auth.uid() or public.app_role() = 'director');

grant select, insert, update, delete on public.courts to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
