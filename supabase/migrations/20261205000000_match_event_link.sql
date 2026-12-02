-- A match can name the scheduled fixture it belongs to.
--
-- The link lives on the match and must point at a match event of the match's own
-- squad, and only one match can report a fixture. Both rules are enforced here, so
-- no client can talk its way around them.
--
-- Row-level security already covers this column: a match is written under the
-- matches policies, which scope by squad, and the event it names is read under the
-- events policies, which scope the same way. No new policy is needed.

alter table public.events
  add constraint events_id_squad_key unique (id, squad_id);

alter table public.matches
  drop constraint matches_event_id_fkey;

alter table public.matches
  add constraint matches_event_fk
  foreign key (event_id, squad_id)
  references public.events (id, squad_id)
  on delete set null (event_id);

create unique index matches_event_key
  on public.matches (event_id)
  where event_id is not null;

-- A match is only reported against a match, never a practice or a tournament.
create function public.matches_event_is_match()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.event_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.events e
    where e.id = new.event_id
      and e.type = 'match'
  ) then
    raise exception 'a match can only be linked to a match event'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger matches_match_event_only
  before insert or update on public.matches
  for each row execute function public.matches_event_is_match();
