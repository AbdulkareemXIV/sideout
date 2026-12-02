import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { HorizontalBars, type BarRow } from "@/components/horizontal-bars";
import { PageHeader } from "@/components/page-header";
import { playerMetrics } from "@/features/analytics/metrics";
import {
  latestByCategory,
  ratingChange,
  sessionAverage,
  trend,
  type RatingSession,
} from "@/features/development/ratings";
import { RatingTrend } from "@/features/development/rating-trend";
import {
  matchState,
  type MatchConfig,
  type MatchEvent,
  type MatchEventInput,
} from "@/features/match/engine";
import { opponentLabel } from "@/features/match/opponent";
import { statLabel } from "@/features/match/stat-labels";
import { createClient } from "@/lib/supabase/server";

import {
  DeleteNoteButton,
  DeleteSessionButton,
  NoteForm,
  RatingSessionForm,
} from "./development-forms";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

const sumCounts = (rows: Record<string, number>[]): Record<string, number> =>
  rows.reduce<Record<string, number>>((acc, counts) => {
    for (const [stat, count] of Object.entries(counts)) {
      acc[stat] = (acc[stat] ?? 0) + count;
    }
    return acc;
  }, {});

export default async function PlayerProfilePage({ params }: Props) {
  const { locale, id } = await params;
  const supabase = await createClient();
  const t = await getTranslations("Player");
  const tSquad = await getTranslations("Squad");
  const tMatch = await getTranslations("Matches");
  const tDev = await getTranslations("Development");
  const common = await getTranslations("Common");
  const format = await getFormatter();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: viewer } = user
    ? await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };
  const canWrite =
    viewer?.role === "director" || viewer?.role === "coach";

  const { data: player } = await supabase
    .from("players")
    .select(
      "id, full_name, jersey_number, primary_position, secondary_position, dominant_hand, height_cm",
    )
    .eq("id", id)
    .maybeSingle();

  if (!player) notFound();

  const { data: memberships } = await supabase
    .from("squad_memberships")
    .select("start_date, end_date, squads (id, name)")
    .eq("player_id", player.id)
    .order("start_date", { ascending: false });

  const current = memberships?.find((row) => row.end_date === null);

  const { data: totalsRows } = await supabase
    .from("match_player_totals")
    .select("match_id, totals")
    .eq("player_id", player.id);

  const matchIds = (totalsRows ?? []).map((row) => row.match_id);

  const { data: matches } =
    matchIds.length > 0
      ? await supabase
          .from("matches")
          .select(
            "id, status, created_at, best_of, set_points, first_serve, lineup_id, opponent_name, opponent_squads:squads!matches_opponent_squad_id_fkey (name), opponent_lineups:lineups!matches_opponent_lineup_id_fkey (name)",
          )
          .in("id", matchIds)
          .order("created_at", { ascending: false })
      : { data: [] };

  const { data: eventRows } =
    matchIds.length > 0
      ? await supabase
          .from("match_events")
          .select("id, match_id, payload")
          .in("match_id", matchIds)
          .order("seq")
      : { data: [] };

  const eventsByMatch = new Map<string, MatchEvent[]>();
  for (const row of eventRows ?? []) {
    const list = eventsByMatch.get(row.match_id) ?? [];
    list.push({ id: row.id, event: row.payload as MatchEventInput });
    eventsByMatch.set(row.match_id, list);
  }

  const setsByMatch = new Map<string, number>();
  for (const match of matches ?? []) {
    const config: MatchConfig = {
      bestOf: match.best_of as 3 | 5,
      setPoints: match.set_points,
      firstServe: match.first_serve as "us" | "them",
    };
    setsByMatch.set(
      match.id,
      matchState(eventsByMatch.get(match.id) ?? [], config).sets.length,
    );
  }

  const totalsByMatch = new Map(
    (totalsRows ?? []).map((row) => [
      row.match_id,
      (row.totals ?? {}) as Record<string, number>,
    ]),
  );

  // One row per match, shared by the charts below and the match history.
  const matchRows = (matches ?? []).map((match) => ({
    match,
    metrics: playerMetrics(totalsByMatch.get(match.id) ?? {}),
    opponent:
      opponentLabel({
        squadName: match.opponent_squads?.name,
        lineupName: match.opponent_lineups?.name,
        name: match.opponent_name,
      }) ?? t("opponent"),
  }));

  const season = playerMetrics(sumCounts(Array.from(totalsByMatch.values())));
  const setsPlayed = Array.from(setsByMatch.values()).reduce(
    (total, sets) => total + sets,
    0,
  );

  const statEntries = Object.entries(
    sumCounts(Array.from(totalsByMatch.values())),
  ).sort(([a], [b]) => a.localeCompare(b));

  const { data: categories } = await supabase
    .from("rubric_categories")
    .select("id, name, description, sort_order")
    .order("sort_order")
    .order("name");

  const { data: sessionRows } = await supabase
    .from("rating_sessions")
    .select(
      "id, rated_on, coach_id, ratings (category_id, score), profiles!rating_sessions_coach_id_fkey (full_name)",
    )
    .eq("player_id", player.id)
    .order("rated_on", { ascending: false });

  const sessions: RatingSession[] = (sessionRows ?? []).map((session) => ({
    id: session.id,
    ratedOn: session.rated_on,
    scores: Object.fromEntries(
      (session.ratings ?? []).map((rating) => [
        rating.category_id,
        rating.score,
      ]),
    ),
  }));

  const latest = latestByCategory(sessions);

  const { data: noteRows } = await supabase
    .from("notes")
    .select(
      "id, body, visibility, created_at, author_id, profiles!notes_author_id_fkey (full_name)",
    )
    .eq("player_id", player.id)
    .order("created_at", { ascending: false });

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
  }).format(new Date());

  const signed = (name: string | undefined) => tDev("signed", { name: name ?? "" });

  const percent = (value: number) =>
    format.number(value, { style: "percent", maximumFractionDigits: 0 });
  const decimal = (value: number) =>
    format.number(value, { maximumFractionDigits: 3 });
  const date = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium" });

  const chartRows = (pick: (metrics: ReturnType<typeof playerMetrics>) => number | null): BarRow[] =>
    matchRows.flatMap((row) => {
      const value = pick(row.metrics);
      return value === null
        ? []
        : [{ label: row.opponent, value, display: decimal(value) }];
    });

  const pointsByMatch: BarRow[] = matchRows.map((row) => ({
    label: row.opponent,
    value: row.metrics.points,
    display: format.number(row.metrics.points, { maximumFractionDigits: 1 }),
  }));
  const efficiencyByMatch = chartRows((metrics) => metrics.hittingEfficiency);
  const receptionByMatch = chartRows((metrics) => metrics.receptionAverage);

  const statTotals: BarRow[] = [...statEntries]
    .sort(([, a], [, b]) => b - a)
    .map(([stat, count]) => ({
      label: statLabel(stat, tMatch),
      value: count,
      display: format.number(count),
    }));

  const details = [
    `${tSquad(`positions.${player.primary_position}`)}`,
    player.secondary_position
      ? tSquad(`positions.${player.secondary_position}`)
      : null,
    tSquad(`hands.${player.dominant_hand}`),
    player.height_cm ? `${format.number(player.height_cm)} ${t("cm")}` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={player.full_name}
        description={details.join(" · ")}
        back={
          current?.squads
            ? { href: `/squads/${current.squads.id}`, label: t("back") }
            : { href: "/squads", label: t("back") }
        }
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: tSquad("back"), href: "/squads" },
          ...(current?.squads
            ? [
                {
                  label: current.squads.name,
                  href: `/squads/${current.squads.id}`,
                },
              ]
            : []),
          { label: player.full_name },
        ]}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("season")}</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            label={t("matches")}
            value={format.number(totalsByMatch.size)}
          />
          <Tile label={t("points")} value={format.number(season.points)} />
          <Tile
            label={t("hittingEfficiency")}
            value={
              season.hittingEfficiency === null
                ? null
                : decimal(season.hittingEfficiency)
            }
            note={t("notEnoughAttempts")}
          />
          <Tile
            label={t("receptionAverage")}
            value={
              season.receptionAverage === null
                ? null
                : format.number(season.receptionAverage, {
                    maximumFractionDigits: 2,
                  })
            }
            note={t("notEnoughAttempts")}
          />
        </dl>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold">{tDev("ratings")}</h2>
          {viewer?.role === "director" ? (
            <a
              href={`/${locale}/academy/rubric`}
              className="text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              {tDev("editRubric")}
            </a>
          ) : null}
        </div>

        {(categories ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{tDev("noRubric")}</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tDev("noRatings")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(categories ?? []).map((category) => {
              const score = latest[category.id];
              const change = ratingChange(sessions, category.id);
              const points = trend(sessions, category.id);

              return (
                <li
                  key={category.id}
                  className="flex flex-col gap-1 rounded-xl border bg-card p-4"
                >
                  <span className="text-sm text-muted-foreground">
                    {category.name}
                  </span>
                  <span className="flex items-baseline gap-2">
                    <span className="font-heading text-2xl font-semibold">
                      {score === undefined ? "—" : format.number(score)}
                    </span>
                    <span className="text-xs text-muted-foreground">/ 10</span>
                    {change === null ? null : (
                      <span
                        className={
                          change > 0
                            ? "text-xs font-medium text-emerald-700 dark:text-emerald-400"
                            : change < 0
                              ? "text-xs font-medium text-destructive"
                              : "text-xs text-muted-foreground"
                        }
                      >
                        {change > 0 ? "+" : ""}
                        {format.number(change)}
                      </span>
                    )}
                  </span>
                  <RatingTrend
                    points={points}
                    summary={tDev("trendSummary", {
                      category: category.name,
                      first: points[0]?.score ?? 0,
                      last: points[points.length - 1]?.score ?? 0,
                    })}
                  />
                </li>
              );
            })}
          </ul>
        )}

        {canWrite ? (
          <RatingSessionForm
            playerId={player.id}
            categories={(categories ?? []).map((category) => ({
              id: category.id,
              name: category.name,
              description: category.description,
            }))}
            today={today}
          />
        ) : null}

        {sessions.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="font-medium">{tDev("sessionHistory")}</h3>
            <ul className="flex flex-col gap-2">
              {(sessionRows ?? []).map((session) => {
                const average = sessionAverage(
                  Object.fromEntries(
                    (session.ratings ?? []).map((rating) => [
                      rating.category_id,
                      rating.score,
                    ]),
                  ),
                );
                const canDelete =
                  session.coach_id === user?.id || viewer?.role === "director";

                return (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3"
                  >
                    <span className="flex flex-col">
                      <span className="font-medium">
                        {date(session.rated_on)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {signed(session.profiles?.full_name)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">
                        {tDev("average")}
                      </span>
                      <span className="font-medium">
                        {average === null
                          ? "—"
                          : format.number(average, {
                              maximumFractionDigits: 1,
                            })}
                      </span>
                      {canDelete ? (
                        <DeleteSessionButton
                          sessionId={session.id}
                          playerId={player.id}
                        />
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("stats")}</h2>
        {statEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noStats")}</p>
        ) : (
          <>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {statEntries.map(([stat, count]) => (
                <div
                  key={stat}
                  className="flex items-baseline justify-between gap-3 border-b pb-1"
                >
                  <dt className="text-sm text-muted-foreground">
                    {statLabel(stat, tMatch)}
                  </dt>
                  <dd className="font-medium">{format.number(count)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted-foreground">
              {t("percentageMetrics")}
            </p>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              <Metric
                label={t("killPercentage")}
                value={season.killPercentage}
                format={percent}
                note={t("notEnoughAttempts")}
              />
              <Metric
                label={t("acePercentage")}
                value={season.acePercentage}
                format={percent}
                note={t("notEnoughAttempts")}
              />
              <Metric
                label={t("serveErrorPercentage")}
                value={season.serveErrorPercentage}
                format={percent}
                note={t("notEnoughAttempts")}
              />
              <Metric
                label={t("perfectPassPercentage")}
                value={season.perfectPassPercentage}
                format={percent}
                note={t("notEnoughAttempts")}
              />
            </dl>
            <p className="text-sm text-muted-foreground">
              {t("perSet", { sets: format.number(setsPlayed) })}
            </p>
            {matchRows.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {statTotals.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                    <h3 className="font-medium">{t("statTotals")}</h3>
                    <p className="text-xs text-muted-foreground">
                      {t("statTotalsNote")}
                    </p>
                    <HorizontalBars
                      rows={statTotals}
                      labelWidth={160}
                      summary={statTotals
                        .map((row) => `${row.label}: ${row.display}`)
                        .join(", ")}
                    />
                  </div>
                ) : null}
                <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                  <h3 className="font-medium">{t("pointsByMatch")}</h3>
                  <p className="text-xs text-muted-foreground">
                    {t("pointsByMatchNote")}
                  </p>
                  <HorizontalBars
                    rows={pointsByMatch}
                    labelWidth={130}
                    summary={pointsByMatch
                      .map((row) => `${row.label}: ${row.display}`)
                      .join(", ")}
                  />
                </div>
                {efficiencyByMatch.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                    <h3 className="font-medium">{t("efficiencyByMatch")}</h3>
                    <p className="text-xs text-muted-foreground">
                      {t("efficiencyByMatchNote")}
                    </p>
                    <HorizontalBars
                      rows={efficiencyByMatch}
                      signed
                      labelWidth={130}
                      summary={efficiencyByMatch
                        .map((row) => `${row.label}: ${row.display}`)
                        .join(", ")}
                    />
                  </div>
                ) : null}
                {receptionByMatch.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                    <h3 className="font-medium">{t("receptionByMatch")}</h3>
                    <p className="text-xs text-muted-foreground">
                      {t("receptionByMatchNote")}
                    </p>
                    <HorizontalBars
                      rows={receptionByMatch}
                      labelWidth={130}
                      summary={receptionByMatch
                        .map((row) => `${row.label}: ${row.display}`)
                        .join(", ")}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("matchHistory")}</h2>
        {(matches ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noMatches")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {matchRows.map(({ match, metrics, opponent }) => {

              return (
                <li
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"
                >
                  <span className="flex flex-col">
                    <span className="font-medium">{opponent}</span>
                    <span className="text-sm text-muted-foreground">
                      {date(match.created_at)}
                      {setsByMatch.get(match.id)
                        ? ` · ${t("sets")}: ${format.number(setsByMatch.get(match.id) ?? 0)}`
                        : ""}
                    </span>
                  </span>
                  <span className="text-sm">
                    <span className="font-medium">
                      {format.number(metrics.points)}
                    </span>{" "}
                    <span className="text-muted-foreground">{t("points")}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {canWrite ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{tDev("notes")}</h2>
          {(noteRows ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{tDev("noNotes")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(noteRows ?? []).map((note) => (
                <li
                  key={note.id}
                  className="flex flex-col gap-2 rounded-xl border bg-card px-4 py-3"
                >
                  <p className="whitespace-pre-line">{note.body}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                    <span>
                      {signed(note.profiles?.full_name)} ·{" "}
                      {date(note.created_at)}
                      {note.visibility === "private" ? (
                        <span className="ms-2 rounded-full border px-2 py-0.5 text-xs">
                          {tDev("private")}
                        </span>
                      ) : null}
                    </span>
                    {note.author_id === user?.id ? (
                      <DeleteNoteButton
                        noteId={note.id}
                        playerId={player.id}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <NoteForm playerId={player.id} />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("squadHistory")}</h2>
        {(memberships ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noSquad")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {(memberships ?? []).map((membership, index) => (
              <li
                key={`${membership.squads?.id ?? index}-${membership.start_date}`}
                className="flex flex-wrap items-baseline gap-x-3"
              >
                <span className="font-medium">
                  {membership.squads?.name ?? t("noSquad")}
                </span>
                <span className="text-muted-foreground">
                  {membership.end_date === null
                    ? t("since", { date: date(membership.start_date) })
                    : t("until", { date: date(membership.end_date) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: string | null;
  note?: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold">
        {value ?? "—"}
      </dd>
      {value === null && note ? (
        <p className="text-xs text-muted-foreground">{note}</p>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  format,
  note,
}: {
  label: string;
  value: number | null;
  format: (value: number) => string;
  note: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b pb-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={
          value === null ? "text-muted-foreground" : "font-medium"
        }
      >
        {value === null ? note : format(value)}
      </dd>
    </div>
  );
}
