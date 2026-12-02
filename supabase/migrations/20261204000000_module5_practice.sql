-- Module 5, part 2: practice plans, their drills, and attendance.
--
-- A plan belongs to one squad and is built from library drills, ordered inside
-- four blocks. Attendance is one row per player per practice, so a player cannot
-- be recorded twice and the database refuses attendance on anything but a practice.

create table public.practice_plans (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  -- Lets an event prove the plan it points at belongs to the same squad.
  constraint practice_plans_id_squad_key unique (id, squad_id)
);

create unique index practice_plans_squad_name_key
  on public.practice_plans (squad_id, lower(name));

create table public.practice_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.practice_plans (id) on delete cascade,
  -- Deleting a drill takes it out of every plan that used it.
  drill_id uuid not null references public.drills (id) on delete cascade,
  block text not null check (
    block in ('warm_up', 'technical', 'game', 'cool_down')
  ),
  sort_order integer not null default 0 check (sort_order >= 0),
  -- Copied from the drill when the item is added, then editable for this plan.
  duration_min integer not null check (duration_min between 1 and 240),
  created_at timestamptz not null default now()
);

create index practice_plan_items_plan_idx
  on public.practice_plan_items (plan_id, block, sort_order);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status text not null check (
    status in ('present', 'late', 'excused', 'unexcused')
  ),
  recorded_by uuid not null references public.profiles (id),
  recorded_at timestamptz not null default now(),
  unique (event_id, player_id)
);

create index attendance_player_idx on public.attendance (player_id);

-- A practice event may run a plan, and the plan must be that squad's plan. Deleting
-- the plan leaves the practice on the calendar, without a plan.
alter table public.events
  add constraint events_practice_plan_fk
  foreign key (practice_plan_id, squad_id)
  references public.practice_plans (id, squad_id)
  on delete set null (practice_plan_id);

-- Attendance only means something for a practice.
create function public.attendance_event_is_practice()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1
    from public.events e
    where e.id = new.event_id
      and e.type = 'practice'
  ) then
    raise exception 'attendance is only recorded for practice events'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger attendance_practice_only
  before insert or update on public.attendance
  for each row execute function public.attendance_event_is_practice();

-- Helpers. Security definer so a policy can read the parent row without
-- re-entering that table's policies.

create function public.manages_plan(target_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.practice_plans p
    where p.id = target_plan_id
      and (public.app_role() = 'director' or public.coaches_squad(p.squad_id))
  );
$$;

create function public.manages_event(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events e
    where e.id = target_event_id
      and (public.app_role() = 'director' or public.coaches_squad(e.squad_id))
  );
$$;

alter table public.practice_plans enable row level security;
alter table public.practice_plan_items enable row level security;
alter table public.attendance enable row level security;

-- Plans are staff-only: the director and the coaches of the squad.
create policy practice_plans_select_staff on public.practice_plans
  for select to authenticated
  using (public.app_role() = 'director' or public.coaches_squad(squad_id));

create policy practice_plans_insert_staff on public.practice_plans
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and (public.app_role() = 'director' or public.coaches_squad(squad_id))
  );

create policy practice_plans_update_staff on public.practice_plans
  for update to authenticated
  using (public.app_role() = 'director' or public.coaches_squad(squad_id))
  with check (public.app_role() = 'director' or public.coaches_squad(squad_id));

create policy practice_plans_delete_staff on public.practice_plans
  for delete to authenticated
  using (public.app_role() = 'director' or public.coaches_squad(squad_id));

-- Plan items follow the plan they belong to.
create policy practice_plan_items_select_staff on public.practice_plan_items
  for select to authenticated
  using (public.manages_plan(plan_id));

create policy practice_plan_items_insert_staff on public.practice_plan_items
  for insert to authenticated
  with check (public.manages_plan(plan_id));

create policy practice_plan_items_update_staff on public.practice_plan_items
  for update to authenticated
  using (public.manages_plan(plan_id))
  with check (public.manages_plan(plan_id));

create policy practice_plan_items_delete_staff on public.practice_plan_items
  for delete to authenticated
  using (public.manages_plan(plan_id));

-- Attendance follows the event's squad and is staff-only.
create policy attendance_select_staff on public.attendance
  for select to authenticated
  using (public.manages_event(event_id));

create policy attendance_insert_staff on public.attendance
  for insert to authenticated
  with check (
    recorded_by = auth.uid() and public.manages_event(event_id)
  );

create policy attendance_update_staff on public.attendance
  for update to authenticated
  using (public.manages_event(event_id))
  with check (
    recorded_by = auth.uid() and public.manages_event(event_id)
  );

create policy attendance_delete_staff on public.attendance
  for delete to authenticated
  using (public.manages_event(event_id));

grant select, insert, update, delete on public.practice_plans to authenticated;
grant select, insert, update, delete on public.practice_plan_items to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
