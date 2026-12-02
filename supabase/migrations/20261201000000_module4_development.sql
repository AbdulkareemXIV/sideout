-- Module 4: player development profiles.
--
-- The director defines the rubric once, coaches rate every player against it, and
-- coaches leave notes. Match stats come from match_player_totals and need no table
-- of their own.

create table public.rubric_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  -- Key levels only, for example {"1": "...", "5": "...", "10": "..."}.
  level_descriptions jsonb not null default '{}'::jsonb
    check (jsonb_typeof(level_descriptions) = 'object'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index rubric_categories_name_key
  on public.rubric_categories (lower(name));

create table public.rating_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  rated_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index rating_sessions_player_idx
  on public.rating_sessions (player_id, rated_on desc);

create table public.ratings (
  session_id uuid not null references public.rating_sessions (id) on delete cascade,
  category_id uuid not null references public.rubric_categories (id) on delete cascade,
  score smallint not null check (score between 1 and 10),
  primary key (session_id, category_id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  visibility text not null default 'shared'
    check (visibility in ('shared', 'private')),
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create index notes_player_idx on public.notes (player_id, created_at desc);

alter table public.rubric_categories enable row level security;
alter table public.rating_sessions enable row level security;
alter table public.ratings enable row level security;
alter table public.notes enable row level security;

-- Everyone reads the rubric, so a 7 means the same thing to every coach.
create policy rubric_categories_select_all on public.rubric_categories
  for select to authenticated
  using (true);

create policy rubric_categories_write_director on public.rubric_categories
  for insert to authenticated
  with check (public.app_role() = 'director');

create policy rubric_categories_update_director on public.rubric_categories
  for update to authenticated
  using (public.app_role() = 'director')
  with check (public.app_role() = 'director');

create policy rubric_categories_delete_director on public.rubric_categories
  for delete to authenticated
  using (public.app_role() = 'director');

-- A rating session is visible to the director, the player's coaches and the
-- player themselves, so a profile shows the player their own growth.
create policy rating_sessions_select_scoped on public.rating_sessions
  for select to authenticated
  using (
    public.app_role() = 'director'
    or public.coaches_player(player_id)
    or player_id = public.own_player_id()
  );

create policy rating_sessions_insert_director_or_coach on public.rating_sessions
  for insert to authenticated
  with check (
    coach_id = auth.uid()
    and (public.app_role() = 'director' or public.coaches_player(player_id))
  );

create policy rating_sessions_update_own_or_director on public.rating_sessions
  for update to authenticated
  using (coach_id = auth.uid() or public.app_role() = 'director')
  with check (coach_id = auth.uid() or public.app_role() = 'director');

create policy rating_sessions_delete_own_or_director on public.rating_sessions
  for delete to authenticated
  using (coach_id = auth.uid() or public.app_role() = 'director');

-- Scores follow their session: readable when the session is, writable by the
-- coach who ran it or by the director.
create policy ratings_select_scoped on public.ratings
  for select to authenticated
  using (
    exists (
      select 1
      from public.rating_sessions s
      where s.id = ratings.session_id
        and (
          public.app_role() = 'director'
          or public.coaches_player(s.player_id)
          or s.player_id = public.own_player_id()
        )
    )
  );

create policy ratings_write_session_owner on public.ratings
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.rating_sessions s
      where s.id = ratings.session_id
        and (s.coach_id = auth.uid() or public.app_role() = 'director')
    )
  );

create policy ratings_delete_session_owner on public.ratings
  for delete to authenticated
  using (
    exists (
      select 1
      from public.rating_sessions s
      where s.id = ratings.session_id
        and (s.coach_id = auth.uid() or public.app_role() = 'director')
    )
  );

-- Shared notes are read by the player's coaches and the director. A private note
-- is read by its author only. Players never read coach notes.
create policy notes_select_scoped on public.notes
  for select to authenticated
  using (
    (
      visibility = 'shared'
      and (public.app_role() = 'director' or public.coaches_player(player_id))
    )
    or (visibility = 'private' and author_id = auth.uid())
  );

create policy notes_insert_director_or_coach on public.notes
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (public.app_role() = 'director' or public.coaches_player(player_id))
  );

create policy notes_update_own on public.notes
  for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy notes_delete_own on public.notes
  for delete to authenticated
  using (author_id = auth.uid());

grant select, insert, update, delete on public.rubric_categories to authenticated;
grant select, insert, update, delete on public.rating_sessions to authenticated;
grant select, insert, delete on public.ratings to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
