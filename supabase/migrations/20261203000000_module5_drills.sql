-- Module 5, part 1: the shared drill library.
--
-- The library belongs to the academy, not to one squad: any coach adds a drill,
-- everyone reads the whole library, and only the drill's author or the director
-- changes it. Skill focus and level are closed lists so search and filters can
-- rely on them; the vocabulary matches the skills coaches rate players on.

create table public.drills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  skill_focus text not null check (
    skill_focus in (
      'serve',
      'reception',
      'setting',
      'attack',
      'block',
      'defense',
      'team_play'
    )
  ),
  level text not null check (level in ('beginner', 'intermediate', 'advanced')),
  duration_min integer not null check (duration_min between 1 and 240),
  min_players integer not null default 1 check (min_players between 1 and 30),
  equipment text not null default '',
  -- Optional diagram image or video link.
  media_url text check (media_url is null or media_url ~ '^https?://'),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create index drills_skill_idx on public.drills (skill_focus, level);
create index drills_duration_idx on public.drills (duration_min);

alter table public.drills enable row level security;

-- Shared reference content, not personal data: every signed-in user reads it.
create policy drills_select_all on public.drills
  for select to authenticated
  using (true);

create policy drills_insert_staff on public.drills
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.app_role() in ('director', 'coach')
  );

create policy drills_update_author_or_director on public.drills
  for update to authenticated
  using (created_by = auth.uid() or public.app_role() = 'director')
  with check (created_by = auth.uid() or public.app_role() = 'director');

create policy drills_delete_author_or_director on public.drills
  for delete to authenticated
  using (created_by = auth.uid() or public.app_role() = 'director');

grant select, insert, update, delete on public.drills to authenticated;
