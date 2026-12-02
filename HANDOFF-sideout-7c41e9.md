# 🧭 Context Handoff — sideout

## 0) Session card
- Date: 2026-12-01
- Session token: `7c41e9`
- Handoff file: `HANDOFF-sideout-7c41e9.md`
- Context window status: `near full` — this file was rewritten at the end of the Module 7 (dashboard) session; resume from here.
- Project / Name: Sideout — volleyball academy app (spec in `spec.md`)
- Project path: `C:\Users\So\.devai\sideout`
- Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind 4 + shadcn/base-ui, next-intl (en/ar, RTL), Supabase (Postgres + Auth + RLS), Zod, Vitest, Recharts
- Run commands: `npm run dev` · `npm run build` · `npm test` (vitest run) · `npm run lint` · `npm run typecheck` · `npx supabase start` · `npx supabase db reset` · `npm run db:seed` · `npm run db:types` (then `npx oxfmt lib/database.types.ts`)

## 1) Goal
Finish the Sideout spec module by module: 4 player development, 5 drills + practice + attendance, 6 schedule + courts + announcements, 7 director dashboard. Every module: migration + RLS + DB tests, domain module + unit tests, server actions + UI, EN + AR copy, seed data, green suite.

## 2) Current state
- ✅ Modules 1–6 complete (earlier sessions), including Module 5 (drills, plans, attendance) and Module 6 (courts, events, announcements).
- ✅ **Match ↔ scheduled event link (this session)** — `matches.event_id` is now filled from the match setup form:
  - `20261205000000_match_event_link.sql`: `events(id, squad_id)` unique key, composite FK `matches(event_id, squad_id) → events(id, squad_id)` with `on delete set null (event_id)`, partial unique index `matches_event_key`, and trigger `matches_match_event_only` (`matches_event_is_match()`) refusing a non-`match` event.
  - `startMatch` accepts `eventId`, verifies the event is readable, same squad, type `match`, and not already linked; new error codes `eventTaken` (23505) and `forbidden` (23503/42501).
  - Match setup form offers a "Scheduled match" select per lineup squad byte, hides fixtures that already have a match, defaults to the only one when there is exactly one, plus a "Not linked" option.
  - Link shown both ways: the match page prints the scheduled slot (date, time, court) linking to `/schedule/[id]/edit`; schedule list rows and month cells link **Report** straight to `/matches/[id]`.
- ✅ **Multi-day events on the grid (this session)** — `eventDays` / `eventsByDay` in `features/schedule/calendar.ts`, the calendar query is an overlap test (`starts_at <= window end AND ends_at >= window start`), month and week share one cell renderer, a continuation day shows `squad · continues` instead of a fake start time, the tooltip carries the full date-time range, and the list view prints the full range for an event that spans days.
- ✅ **Module 7 (director dashboard) complete (this session)** — `/dashboard`, director only, others redirected to `/squads`; director lands on it from `/` and the nav shows it above Squads.
  - `features/dashboard/metrics.ts` (pure: `attendanceRate`, `attendanceTrend`, `squadResults`, `ratingChangeByCategory`, `playersForReview`, `coachActivity`) + `features/dashboard/data.ts` (`loadDashboard`), page renders academy totals, per-squad cards with an `AttendanceTrend` sparkline, category-change table, review list and coach activity.
  - Thresholds as agreed: low attendance under 80% with at least 5 practices logged; falling ratings = a category down 1+ point, or a session average below the previous one; late counts as attended and is reported separately.
  - Empty states say so in words instead of printing a fake 0%.
- ✅ **Dashboard read the match log through the PostgREST 1000-row cap (fixed this session)** — with 10 seeded matches (~150 events each) the dashboard saw no completed log, so every squad showed 0-0. `loadMatchEvents` in `features/dashboard/data.ts` now pages with `.range()` ordered by `match_id, seq`. Regression test `tests/db/dashboard.test.ts` writes a 1150-event log and asserts a 1-0 / 2-sets result; it failed (0) before the fix.
- ✅ Seed `clearDemoData` now clears `matches` first, so a re-seed no longer trips over the match rows and their fixture links.
- 🔄 In progress now: nothing running. Production build serving on `http://localhost:3000` (`npm start`, log in `server.log`).
- ⬜ Not started: deployment + README live link, pushing the five local migrations to hosted Supabase (the user does this himself), native review of the Arabic copy.

**Verified at handoff:** `npm run typecheck` clean, `npm run lint` clean, `npm run build` succeeds, `npm test` = **362 passed / 30 files**, `npm run db:seed` succeeds (4 squads, 50 players, 8 rubric categories, 2 courts, 10 drills, 1 plan, 24 past practices, 10 finished matches with logs, 3 review-flagged players). `curl` smoke check on the production build: `/en/sign-in` 200, `/ar/sign-in` 200, `/en/dashboard` 307, `/en/schedule` 307. No 500s.

Not verified: the pages in a browser. The user tests the UI himself; **browser automation is off-limits** (it hangs for hours — never run `browser__browser_task` or Playwright on this project).

## 3) File map
| File | Role |
| --- | --- |
| `features/analytics/metrics.ts` | Player stat formulas |
| `features/dashboard/metrics.ts` | Dashboard maths: `attendanceRate`, `attendanceTrend`, `squadResults`, `ratingChangeByCategory`, `playersForReview`, `coachActivity` |
| `features/dashboard/data.ts` | `loadDashboard(supabase)` — batched reads + `loadMatchEvents` paging |
| `app/[locale]/(app)/dashboard/page.tsx` | Director dashboard (redirects everyone else to `/squads`) |
| `features/development/*` | Ratings, rubric, notes actions/domain/tests |
| `features/schedule/calendar.ts` | Riyadh-time calendar arithmetic + `eventDays` / `eventsByDay` |
| `features/schedule/actions.ts`, `schemas.ts` | Event / announcement / court actions |
| `app/[locale]/(app)/schedule/page.tsx` | Calendar (month, week, list) + Report links + announcements |
| `app/[locale]/(app)/schedule/schedule-forms.tsx` | Client forms for events and announcements |
| `app/[locale]/(app)/schedule/new`, `[id]/edit`, `[id]/attendance` | Event create / edit / attendance |
| `app/[locale]/(app)/academy/courts/*` | Director court management |
| `features/match/actions.ts` | `startMatch` (incl. `eventId`), log/undo/finish/recalculate |
| `app/[locale]/(app)/matches/new/*` | Match setup page + form with the scheduled-match select |
| `app/[locale]/(app)/matches/[id]/page.tsx` | Live match + scheduled slot line |
| `supabase/migrations/20261201000000_module4_development.sql` | Module 4 tables + RLS |
| `supabase/migrations/20261202000000_module6_schedule.sql` | Module 6 tables + exclusion constraint + RLS |
| `supabase/migrations/20261203000000_module5_drills.sql` | `drills` + RLS |
| `supabase/migrations/20261204000000_module5_practice.sql` | Plans, items, attendance, plan↔event FK |
| `supabase/migrations/20261205000000_match_event_link.sql` | Match ↔ event composite FK, unique index, type trigger |
| `tests/db/dashboard.test.ts` | Regression: a 1150-event match log still counts as a result |
| `tests/db/schedule.test.ts` | 15 RLS / constraint tests (court clash, scoping, announcements) |
| `tests/db/match-event.test.ts` | 6 tests: own-squad link, other squad, practice event, second match, delete unlinks |
| `tests/unit/dashboard-metrics.test.ts` | Dashboard maths incl. the thresholds and empty cases |
| `tests/unit/calendar.test.ts` | 13 calendar tests |
| `tests/unit/calendar-multi-day.test.ts` | 13 multi-day span / overlap-placement tests |
| `tests/unit/match-start.test.ts` | 19 start tests incl. the fixture link and `eventTaken` |
| `features/practice/*` | Drill / plan / attendance schemas, actions, plan totals |

## 4) Decisions & conventions
- **Module order (user's decision): Module 6 before Module 5.**
- **Dashboard thresholds (user's accepted defaults):** low attendance = under 80% of the season with at least 5 practices logged; falling ratings = a category down 1+ point between the last two sessions, or a session average below the previous one; "late" counts as attended in the rate and is shown separately.
- **A fixture can carry exactly one match** (user's decision): the form hides fixtures that already have a match, and the server answers `eventTaken` both on its pre-check and on a lost race (`23505`).
- **The seed camp is type `other`** (user's decision) — a camp is neither a practice (no attendance link) nor a tournament.
- **Multi-day events show on every day they span** (user's decision), not only their start day. The end is half-open: an event finishing at midnight stops on the day before.
- Private notes are author-only; the director reads shared notes only; players never read coach notes.
- Players see their own ratings and match stats.
- Rubric seeded with the spec's 8 categories; director can edit/delete.
- Calendar weeks start **Sunday** (Saudi working week). All times are Riyadh (+03:00, no DST) — `features/schedule/calendar.ts` is the single place that converts.
- Court clashes are enforced by the **database**, not only the form; the form shows the `courtTaken` message.
- Academy-wide announcements (`squad_id null`) can only be posted by the director; coaches post to their own squads.
- Server actions take `(locale, previousState, formData)` and return `{ error, done, field }`; client forms use `useActionState` + `toast` + `FieldError`. The match actions take a plain object and return `{ error }` (`forbidden | invalidInput | notReady | eventTaken | failed`).
- `events` has **no opponent/title column**, so the fixture option is labelled with squad + date/time + court. Do not invent an opponent for a scheduled fixture.
- No formatter installed: run `npx oxfmt lib/database.types.ts` after `npm run db:types`.
- `Date.now()` is rejected by the React purity lint rule in render — use `new Date()`.
- **Any query that can return more than 1000 rows must page with `.range()`** (PostgREST caps a response at 1000 and truncates silently). `loadMatchEvents` in `features/dashboard/data.ts` is the reference implementation.
- Ask the user instead of guessing on privacy, data-model and scope decisions.

## 5) Next steps

- [x] Hosted push done on 2026-12-02: all five migrations applied to `edkiuuttlmyvcwukeqxk`, `db push --dry-run` reports "Remote database is up to date". The repository secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` are set, so `.github/workflows/migrations.yml` runs from here on.
- [x] Hosted database seeded with the demo academy (4 squads, 50 players, 10 drills, 24 past practices, 10 finished matches, 150 ratings). Logins: `director`, `omar.u16`, `layla.u18`, `noura.u16`.
- [ ] Deployment + README live link (host not chosen yet; the user picks it).
- [ ] Native review of the Arabic copy before launch.
- [ ] Optional: a season date-range filter on the dashboard (today it shows everything logged, per the agreed default).

## 6) Open questions / issues / blockers
- None blocking. The schedule **list** view now uses the same overlap filter as the grid (fixed).
- A long match log is read in 1000-row pages; any new query on `match_events` that can exceed that must page the same way.
- Migration delivery (user's decision, middle ground): pull requests touching `supabase/migrations/` only **plan** (`db push --dry-run`, SQL in the job summary, skipped for fork PRs); a merge to `main` **applies** (`db push --yes`), serialised by a `concurrency` group so two merges cannot race. The first hosted push stays manual. `tests/unit/migrations-workflow.test.ts` pins this contract, including that `ci.yml` never touches the hosted database.

## 7) Important code / interfaces
- `dayKey(instant, timeZone?)`, `riyadhInstant("2027-01-10T16:00") → Date | null`, `localDateTimeValue(iso)`, `monthGrid(year, monthIndex, weekStartsOn = 0)`, `weekDays(key, weekStartsOn = 0)`, `rangeInstants(days)`, `groupByDay(items)`.
- `eventDays(startsAt, endsAt, timeZone?) → string[]` — inclusive Riyadh day keys, half-open end, zero-length/inverted ranges collapse to the start day.
- `eventsByDay(items, days, timeZone?) → Map<string, { item, startsHere, endsHere }[]>` — places an event on every visible day it covers, ordered by start time then id.
- `ScheduleActionState = { error: "forbidden" | "invalidInput" | "courtTaken" | "timeOrder" | "planMismatch" | "notFound" | "failed" | null; done: boolean; field?: string | null }`.
- `startMatch({ locale, lineupId, opponentLineupId?, opponentName?, eventId?, bestOf, setPoints, firstServe })` → `{ error, matchId? }`.
- RLS helpers: `app_role()`, `coaches_squad(squad_id)`, `coaches_player(player_id)`, `own_player_id()`, `own_squad_id()`, `manages_event(event_id)`, `manages_plan(plan_id)`.

## 8) Notes
- Local Supabase + Docker running. `npx supabase db reset` then `npm run db:seed` gives 4 squads, 50 players, 8 rubric categories, 3 rating sessions per player, 2 courts, 5 upcoming events (three Monday practices, the two-day U14 camp, the U16 Saturday match), 2 announcements, 10 drills, 1 practice plan (5 items), 24 past practices with attendance, and 10 finished matches with full event logs. The director dashboard therefore has real numbers: U16 3-1, U18 2-1, U14 1-1, Senior 1-0, attendance 88.7%.
- DB tests build their own world via `tests/db/harness.ts`, but seed rows are visible, so scope queries to the world (squad ids, match ids) instead of asserting global totals.
- Arabic copy is AI-drafted; needs native review before launch (dashboard strings added this session: `Dashboard.*`, `Nav.dashboard`).

## 9) Working notes — tooling gotchas that cost time
- **No browser automation, ever.** `browser__browser_task` and the Playwright MCP hang for hours with no reply. The user tests the UI himself. Verify with `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and a `curl` status check instead.
- **`edit` tags go stale after every patch.** Each edit returns a new `[path#TAG]`; re-`read` the region before the next patch or the line numbers no longer match. Never write `-` rows in a patch body (that is `PUT N:` with no `+` rows), and insert with `PUT >N:`.
- **Windows shell:** `bash` here is cmd.exe — `;` does not chain, use `&&`. No `tail`, no `ls`. Use `dir /b`, `type file`, `findstr`, and pipe long output through `more`. `timeout /t 8 >nul` fails with "Input redirection is not supported" under the tool.
- **Restarting the production server:** `netstat -ano | findstr :3000` → `taskkill /F /PID <pid>` → `npm run build` → `powershell -NoProfile -Command "Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm start > server.log 2>&1' -WindowStyle Hidden"`. `cmd /c start ...` looks like it works but the child is killed (log ends with `^C^C`), so the port never opens.
- **Smoke check without a browser:** `powershell -NoProfile -Command "curl.exe -s -o NUL -w '%{http_code}' http://localhost:3000/en/schedule"` should be `307` (auth redirect) when signed out; `500` means the page throws. `/en/sign-in` and `/ar/sign-in` should be `200`.
- **`clearDemoData` in the seed is ordered and column-aware.** Add new tables to the `[table, column]` list in FK-safe order; `attendance` has no `created_at`, it keys off `recorded_at`.
- **Supabase types are generated** into `lib/database.types.ts` via `npx supabase gen types typescript --local`, then `npx oxfmt lib/database.types.ts`. `select()` embeds return snake_case (`duration_min`, not `durationMin`) — map before passing to helpers. Trigger functions (e.g. `matches_event_is_match`) do not appear in the generated types.
- **Migrations are pushed to hosted Supabase by the user**, not by the agent.

---
**First thing the new chat should do:** read this file, run `npm test` to confirm it is still green (369 tests), then take the remaining work: deployment and the Arabic review.
