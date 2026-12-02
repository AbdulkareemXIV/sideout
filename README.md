# Sideout

The website of Sideout Academy, a volleyball academy. Directors, coaches and
players each sign in to their own view: squads and rosters, player accounts,
lineups and rotations, practices and court bookings, match scoring and player
development.

## Features

- Accounts for three roles — director, coach, player — with password changes on
  first sign-in and password resets by the director or a coach.
- Squads with rosters, coach assignments, and player moves that keep their
  history.
- Player records: position, dominant hand, height, jersey number.
- English and Arabic, with the layout flipping to right-to-left.

## Tech stack

Next.js (App Router) with TypeScript, Supabase (Postgres, Auth and row-level
security), Tailwind CSS and shadcn/ui, next-intl, Zod and Vitest, on Vercel.
Recharts draws the dashboard charts.

## Status

Modules 1 to 7 of the spec are built: accounts and squads, lineups and match
scoring, player development, the drill library and practice attendance, the
schedule with courts and announcements, and the director dashboard. The hosted
project has every migration applied and the demo academy seeded, and the site runs
on Vercel, redeploying from `main`.

Still open: the Arabic copy has not had a native review, and the dashboard shows
the whole season rather than a chosen range.

## How the app is built

- The spec's Module 6 (schedule) was built before Module 5 (drills and practice),
  because a practice is an event on the calendar.
- Every time is Riyadh time (+03:00, no daylight saving) and weeks start on
  Sunday. `features/schedule/calendar.ts` is the only place that converts.
- A multi-day event shows on every day it spans, not only its start day. The end
  is half-open: an event that ends at midnight stops on the day before.
- A court cannot be double-booked. The database enforces it with an exclusion
  constraint, so the rule holds even if a form is bypassed.
- A scheduled fixture carries at most one match. The setup form hides fixtures
  that already have one, and the server answers `eventTaken` if two requests race.
- `events` has no opponent or title column, so a fixture is labelled with its
  squad, date, time and court. An opponent is only named on the match itself.
- Private notes are read by their author only, the director reads shared notes,
  and players never read coach notes. Players see their own ratings and stats.
- Academy-wide announcements (no squad) are posted by the director; a coach posts
  to the squads they coach.
- Low attendance on the dashboard is under 80% with at least five practices
  logged. A rating is falling when a category drops a point or more between the
  last two sessions, or a session average falls below the previous one. Late
  counts as attended and is reported separately.
- Server actions take `(locale, previousState, formData)` and return
  `{ error, done, field }`; the forms use `useActionState` with a toast and an
  inline field error.

## Code map

| Path | Role |
| --- | --- |
| `features/*/` | One folder per domain: schemas, server actions, pure maths |
| `features/analytics/metrics.ts` | Player stat formulas |
| `features/development/` | Ratings, rubric and coach notes |
| `features/practice/` | Drill library, practice plans and their totals |
| `features/schedule/` | Calendar arithmetic, events, courts, announcements |
| `features/dashboard/` | Dashboard maths and its batched reads |
| `features/match/actions.ts` | Start a match, log, undo, finish, recalculate |
| `app/[locale]/(app)/` | The signed-in screens, one folder per module |
| `tests/db/` | RLS, constraints and queries against local Supabase |
| `tests/unit/` | Pure functions: calendar, metrics, ratings, schemas |
| `supabase/migrations/` | The only source of schema truth |

## Live demo

<https://sideout-beige.vercel.app> — Vercel deploys `main` on every push, and the
site talks to the hosted Supabase project. Sign in with one of the demo accounts
below.

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- Docker Desktop, running
- Git

## Running it locally

```
git clone <repo>
cd sideout
npm install
npm run setup
npm run dev
```

`npm run setup` starts local Supabase, applies the migrations, writes
`.env.local` from the local stack and seeds the demo academy. Then open
<http://localhost:3000>.

## Demo logins

The same four usernames exist everywhere; the passwords differ by environment.

### Local copy, after `npm run setup`

| Username | Password | What it shows |
| --- | --- | --- |
| `director` | `Demo1234!` | The whole academy |
| `omar.u16` | `Demo1234!` | A coach's view |
| `layla.u18` | `Demo1234!` | That coaches cannot see each other's squads |
| `noura.u16` | `Demo1234!` | The read-only player view |

The passwords above only work on a local copy seeded by `npm run setup`. They
come from `DEMO_*_PASSWORD` in `.env.local`; `.env.example` holds the defaults.

### Live site and previews

| Username | Password | What it shows |
| --- | --- | --- |
| `director` | shared privately | The whole academy |
| `omar.u16` | shared privately | A coach's view |
| `layla.u18` | shared privately | That coaches cannot see each other's squads |
| `noura.u16` | shared privately | The read-only player view |

The live site and its previews use different passwords, set in the hosting
environment and never committed here. Ask whoever runs the deployment for them.

On either environment, the four demo accounts sign in directly. The other seeded
players start on the same demo password and are asked to choose a new one on
their first sign-in.

## Tests

```
npm test
```

The database tests run against local Supabase, so run `npm run setup` once first.
`npm run typecheck`, `npm run lint` and `npm run build` are the other gates.

## Demo tour

As the director (`director`):

1. Open **Squads** and pick U16.
2. Move a player to U18 — the player leaves the U16 roster and appears in U18.
3. Add a player, then create an account for **Ola Mahmoud** or **Zain Abbas**
   (the two U16 players seeded without one) and note the temporary password.

As the U16 coach (`omar.u16`):

1. Only U16 is listed; U18 does not appear anywhere.
2. Add a player and create an account for one of your players.

As the U16 player (`noura.u16`):

1. The squad and roster are visible and read-only.

Anywhere:

1. Switch the language to Arabic and the layout flips to right-to-left.

## Useful commands

- `npm run db:seed` — restore the demo academy to its starting state.
- `npm run db:types` — regenerate `lib/database.types.ts` after a migration.
- `npx supabase status` — the local URLs, keys and Studio address.

## Working notes

- `npx supabase db reset` then `npm run db:seed` gives 4 squads, 50 players,
  8 rubric categories, 2 courts, 10 drills, 1 practice plan, 24 past practices
  with attendance, and 10 finished matches with full event logs, so the dashboard
  has real numbers to show.
- The database tests build their own squads and players, but seeded rows are
  visible to them: scope a query to the rows the test created instead of
  asserting a global total.
- PostgREST returns at most 1000 rows and truncates the rest without an error.
  Any query that can return more must page with `.range()`; `loadMatchEvents` in
  `features/dashboard/data.ts` is the reference.
- `lib/database.types.ts` is generated by `npm run db:types` and formatted with
  `npx oxfmt` — no other formatter is installed. A trigger function does not
  appear in the generated types.
- The seed clears the demo rows in a fixed order that respects the foreign keys.
  A new table goes into the `[table, column]` list in `clearDemoData` in FK-safe
  order, and `attendance` keys off `recorded_at`, not `created_at`.
- The Arabic copy is a draft and needs a native review before launch.

## Migrations and the hosted database

`supabase/migrations/` is the only source of schema truth. CI applies it to a
fresh local database, and the workflow `.github/workflows/migrations.yml` keeps
the hosted project in step:

- a pull request that touches `supabase/migrations/` prints the SQL that would
  run on the hosted database (`supabase db push --dry-run`) in the job summary;
  it never applies anything;
- a merge to `main` pushes the migrations for real, one run at a time.

It needs two repository secrets, `SUPABASE_ACCESS_TOKEN` (a personal access
token from the Supabase dashboard) and `SUPABASE_DB_PASSWORD` (the hosted
database password). The project ref defaults to the one in
`.env.production.local`; set the `SUPABASE_PROJECT_ID` repository variable to
override it.

The first push is done by hand so the SQL is read once before it touches
production:

```
npx supabase link --project-ref <ref>
npx supabase db push
```

After that, merging to `main` applies anything new.

## Troubleshooting

**Docker is not running.** Start Docker Desktop, wait for it to finish starting,
then run `npm run setup` again.

**Ports 54321 to 54324 are already in use.** Another Supabase project is running.
Stop it with `npx supabase stop` in that project, or stop this one and start it
again.

**The data looks wrong or half-seeded.** Run `npx supabase stop`, then
`npm run setup` again: it resets the database and reseeds from scratch.
