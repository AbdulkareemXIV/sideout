import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";

import { HorizontalBars } from "@/components/horizontal-bars";
import { PageHeader } from "@/components/page-header";
import { playerMetrics } from "@/features/analytics/metrics";
import {
  matchState,
  type MatchEvent,
  type MatchEventInput,
} from "@/features/match/engine";
import { opponentLabel } from "@/features/match/opponent";
import { createClient } from "@/lib/supabase/server";

export default async function MatchReportPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations("Matches");
  const format = await getFormatter();
  const supabase = await createClient();

  const { data: match } = await supabase
    .from("matches")
    .select(
      "id, lineup_id, opponent_lineup_id, opponent_name, best_of, set_points, first_serve, status",
    )
    .eq("id", id)
    .maybeSingle();

  if (!match) notFound();

  const { data: lineups } = await supabase
    .from("lineups")
    .select("id, name, positions, squads (name)")
    .in(
      "id",
      [match.lineup_id, match.opponent_lineup_id].filter(
        (lineupId): lineupId is string => Boolean(lineupId),
      ),
    );

  const ours = lineups?.find((lineup) => lineup.id === match.lineup_id);
  const theirs = lineups?.find((lineup) => lineup.id === match.opponent_lineup_id);
  const opponentName =
    opponentLabel({
      squadName: theirs?.squads?.name,
      lineupName: theirs?.name,
      name: match.opponent_name,
    }) ?? t("opponent");

  const { data: eventRows } = await supabase
    .from("match_events")
    .select("id, payload")
    .eq("match_id", match.id)
    .order("seq");

  const events: MatchEvent[] = (eventRows ?? []).map((row) => ({
    id: row.id,
    event: row.payload as MatchEventInput,
  }));

  const starters = ours ? Object.values(ours.positions as Record<string, string>) : [];

  const state = matchState(events, {
    bestOf: match.best_of as 3 | 5,
    setPoints: match.set_points,
    firstServe: match.first_serve as "us" | "them",
    lineups: { us: starters },
  });

  const playerIds = Array.from(
    new Set([...starters, ...state.court.us, ...Object.keys(state.totals)]),
  );
  const { data: players } = await supabase
    .from("players")
    .select("id, full_name, jersey_number")
    .in("id", playerIds.length > 0 ? playerIds : ["00000000-0000-0000-0000-000000000000"]);
  const byId = new Map((players ?? []).map((player) => [player.id, player]));

  const label = (playerId: string) => {
    const player = byId.get(playerId);
    return player
      ? `${player.jersey_number ?? ""} ${player.full_name}`.trim()
      : t("unknownPlayer");
  };

  // Everything here is read back from the log, so the report shows exactly what
  // the engine replays, not a second count kept somewhere else.
  const rows = Object.entries(state.totals)
    .map(([playerId, counts]) => ({
      playerId,
      label: label(playerId),
      digs: counts["dig.in"] ?? 0,
      metrics: playerMetrics(counts),
    }))
    .sort(
      (a, b) =>
        b.metrics.points - a.metrics.points || a.label.localeCompare(b.label),
    );

  const team = playerMetrics(
    Object.values(state.totals).reduce<Record<string, number>>((acc, counts) => {
      for (const [stat, count] of Object.entries(counts)) {
        acc[stat] = (acc[stat] ?? 0) + count;
      }
      return acc;
    }, {}),
  );

  const percent = (value: number | null) =>
    value === null
      ? "—"
      : format.number(value, { style: "percent", maximumFractionDigits: 0 });
  const efficiency = (value: number | null) =>
    value === null
      ? "—"
      : format.number(value, {
          minimumFractionDigits: 3,
          maximumFractionDigits: 3,
        });
  const average = (value: number | null) =>
    value === null
      ? "—"
      : format.number(value, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  const points = (value: number) =>
    format.number(value, { maximumFractionDigits: 1 });

  const won = state.setsWon.us > state.setsWon.them;
  const scored = rows.some((row) => row.metrics.points > 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`${ours?.squads?.name ?? ""} vs ${opponentName}`}
        description={
          state.finished
            ? won
              ? t("reportWon", { us: state.setsWon.us, them: state.setsWon.them })
              : t("reportLost", { us: state.setsWon.us, them: state.setsWon.them })
            : t("reportInProgress")
        }
        back={{ href: `/matches/${match.id}`, label: t("backToLive") }}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("teamTotals")}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noStats")}</p>
        ) : (
          <>
            <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label={t("points")} value={points(team.points)} />
              <Stat label={t("kills")} value={format.number(team.kills)} />
              <Stat label={t("errors")} value={format.number(team.attackErrors)} />
              <Stat
                label={t("hittingEfficiency")}
                value={efficiency(team.hittingEfficiency)}
              />
              <Stat label={t("acePercent")} value={percent(team.acePercentage)} />
              <Stat
                label={t("receptionAverage")}
                value={average(team.receptionAverage)}
              />
            </dl>
            <p className="text-xs text-muted-foreground">
              {t("percentagesNote")}
            </p>
          </>
        )}
      </section>

      {scored ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">{t("pointsByPlayer")}</h2>
            <p className="text-sm text-muted-foreground">{t("pointsNote")}</p>
          </div>
          <HorizontalBars
            rows={rows.map((row) => ({
              label: row.label,
              value: row.metrics.points,
              display: points(row.metrics.points),
            }))}
            labelWidth={170}
            summary={rows
              .map((row) => `${row.label}: ${points(row.metrics.points)}`)
              .join(", ")}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("playerTotals")}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noStats")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">{t("playerTotals")}</caption>
              <thead>
                <tr className="text-muted-foreground">
                  <th scope="col" className="pb-2 text-start font-medium">
                    {t("player")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("points")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("kills")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("errors")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("attempts")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("hittingEfficiency")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("acePercent")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("reception")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("receptionAverage")}
                  </th>
                  <th scope="col" className="pb-2 text-end font-medium">
                    {t("digs")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.playerId} className="border-t tabular-nums">
                    <th scope="row" className="py-2 text-start font-normal">
                      {row.label}
                    </th>
                    <td className="py-2 text-end font-medium">
                      {points(row.metrics.points)}
                    </td>
                    <td className="py-2 text-end">
                      {format.number(row.metrics.kills)}
                    </td>
                    <td className="py-2 text-end">
                      {format.number(row.metrics.attackErrors)}
                    </td>
                    <td className="py-2 text-end">
                      {format.number(row.metrics.attackAttempts)}
                    </td>
                    <td className="py-2 text-end">
                      {efficiency(row.metrics.hittingEfficiency)}
                    </td>
                    <td className="py-2 text-end">
                      {percent(row.metrics.acePercentage)}
                    </td>
                    <td className="py-2 text-end">
                      {format.number(row.metrics.receptionAttempts)}
                    </td>
                    <td className="py-2 text-end">
                      {average(row.metrics.receptionAverage)}
                    </td>
                    <td className="py-2 text-end">{format.number(row.digs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("sets")}</h2>
        {state.sets.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noSets")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {state.sets.map((set, index) => (
              <li key={index} className="flex gap-3">
                <span className="text-muted-foreground">
                  {t("set")} {index + 1}
                </span>
                <span className="font-medium">
                  {set.us} – {set.them}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("substitutions")}</h2>
        {state.exchanges.us.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noSubstitutions")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {state.exchanges.us.map((exchange, index) => (
              <li key={index}>
                {label(exchange.out)} → {label(exchange.in)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href={`/${locale}/matches/${match.id}`}
        className="text-sm font-medium underline-offset-4 hover:underline"
      >
        {t("backToLive")}
      </Link>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
