import { getFormatter, getTranslations } from "next-intl/server";

import { HorizontalBars, type BarRow } from "@/components/horizontal-bars";
import { PageHeader } from "@/components/page-header";
import { AttendanceTrend } from "@/features/dashboard/attendance-trend";
import { loadDashboard } from "@/features/dashboard/data";
import { MIN_ATTENDANCE_SESSIONS } from "@/features/dashboard/metrics";
import { SeasonAttendance, type SeasonPoint } from "@/features/dashboard/season-attendance";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function DashboardPage({ params }: Props) {
  const { locale } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect({ href: "/sign-in", locale });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "director") {
    return redirect({ href: "/squads", locale });
  }

  const data = await loadDashboard(supabase);
  const t = await getTranslations("Dashboard");
  const format = await getFormatter();

  const percent = (value: number) =>
    format.number(value, { style: "percent", maximumFractionDigits: 0 });
  const change = (value: number) =>
    format.number(value, {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    });
  const date = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium" });
  const month = (key: string) =>
    format.dateTime(new Date(`${key}-01T00:00:00Z`), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

  const changesBySquadCategory = new Map(
    data.categoryChanges.map((row) => [`${row.squadId}:${row.categoryId}`, row]),
  );

  const hasSquads = data.squads.length > 0;

  const seasonPoints: SeasonPoint[] = data.totals.trend.map((point) => ({
    label: month(point.key),
    rate: point.rate,
  }));
  const seasonFirst = data.totals.trend[0];
  const seasonLast = data.totals.trend[data.totals.trend.length - 1];

  // The academy's change per category, weighted by the players behind each squad.
  const categoryRows: BarRow[] = data.categories.flatMap((category) => {
    const rows = data.categoryChanges.filter(
      (row) => row.categoryId === category.id,
    );
    const players = rows.reduce((total, row) => total + row.players, 0);

    if (players === 0) return [];

    const average =
      rows.reduce((total, row) => total + row.average * row.players, 0) /
      players;

    return [{ label: category.name, value: average, display: change(average) }];
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("title")} description={t("subtitle")} />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("academy")}</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Tile label={t("squads")} value={format.number(data.totals.squads)} />
          <Tile
            label={t("players")}
            value={format.number(data.totals.players)}
          />
          <Tile
            label={t("practices")}
            value={format.number(data.totals.practices)}
          />
          <Tile
            label={t("matches")}
            value={format.number(data.totals.matches)}
          />
          <Tile
            label={t("attendanceRate")}
            value={
              data.totals.attendance.rate === null
                ? null
                : percent(data.totals.attendance.rate)
            }
            note={t("noPractices")}
          />
        </dl>
      </section>

      {seasonFirst && seasonLast && seasonPoints.length > 1 ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold">{t("attendanceHeading")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("attendanceNote")}
            </p>
          </div>
          <SeasonAttendance
            points={seasonPoints}
            summary={t("trendSummary", {
              from: month(seasonFirst.key),
              to: month(seasonLast.key),
              first: percent(seasonFirst.rate),
              last: percent(seasonLast.rate),
            })}
          />
        </section>
      ) : null}

      {!hasSquads ? (
        <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">{t("empty")}</p>
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">{t("squadsHeading")}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.squads.map((squad) => {
                const trend = squad.trend;
                const first = trend[0];
                const last = trend[trend.length - 1];

                return (
                  <li key={squad.id}>
                    <Link
                      href={`/squads/${squad.id}`}
                      className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-ring hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="flex flex-col">
                          <span className="font-medium">{squad.name}</span>
                          <span className="text-sm text-muted-foreground">
                            {squad.ageGroup}
                          </span>
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {t("playersCount", { count: squad.players })}
                        </span>
                      </span>

                      <span className="grid grid-cols-2 gap-2 text-sm">
                        <span className="flex flex-col">
                          <span className="text-muted-foreground">
                            {t("attendance")}
                          </span>
                          <span className="font-medium">
                            {squad.attendance.rate === null
                              ? "—"
                              : percent(squad.attendance.rate)}
                          </span>
                          {squad.attendance.rate === null ? (
                            <span className="text-xs text-muted-foreground">
                              {t("noPracticesYet", {
                                count: MIN_ATTENDANCE_SESSIONS,
                              })}
                            </span>
                          ) : squad.attendance.low ? (
                            <span className="text-xs font-medium text-destructive">
                              {t("lowAttendanceFlag")}
                            </span>
                          ) : null}
                        </span>

                        <span className="flex flex-col">
                          <span className="text-muted-foreground">
                            {t("results")}
                          </span>
                          <span className="font-medium">
                            {squad.results.won + squad.results.lost === 0
                              ? "—"
                              : t("wonLost", {
                                  won: format.number(squad.results.won),
                                  lost: format.number(squad.results.lost),
                                })}
                          </span>
                          {squad.results.setRatio === null ? null : (
                            <span className="text-xs text-muted-foreground">
                              {t("setRatio", {
                                ratio: format.number(squad.results.setRatio, {
                                  maximumFractionDigits: 2,
                                }),
                              })}
                            </span>
                          )}
                        </span>

                        <span className="flex flex-col">
                          <span className="text-muted-foreground">
                            {t("ratingChange")}
                          </span>
                          <span
                            className={
                              squad.ratingChange === null
                                ? "font-medium text-muted-foreground"
                                : squad.ratingChange > 0
                                  ? "font-medium text-emerald-700 dark:text-emerald-400"
                                  : squad.ratingChange < 0
                                    ? "font-medium text-destructive"
                                    : "font-medium"
                            }
                          >
                            {squad.ratingChange === null
                              ? "—"
                              : change(squad.ratingChange)}
                          </span>
                          {squad.ratingChange === null ? (
                            <span className="text-xs text-muted-foreground">
                              {t("noRatingChange")}
                            </span>
                          ) : null}
                        </span>

                        <span className="flex flex-col">
                          <span className="text-muted-foreground">
                            {t("late")}
                          </span>
                          <span className="font-medium">
                            {format.number(squad.attendance.late)}
                          </span>
                        </span>
                      </span>

                      {first && last ? (
                        <AttendanceTrend
                          points={trend}
                          summary={t("trendSummary", {
                            from: month(first.key),
                            to: month(last.key),
                            first: percent(first.rate),
                            last: percent(last.rate),
                          })}
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-semibold">{t("byCategory")}</h2>
              <p className="text-sm text-muted-foreground">
                {t("byCategoryNote")}
              </p>
            </div>
            {categoryRows.length > 0 ? (
              <HorizontalBars
                rows={categoryRows}
                signed
                labelWidth={150}
                summary={categoryRows
                  .map((row) => `${row.label} ${row.display}`)
                  .join(", ")}
              />
            ) : null}
            {data.categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("noCategories")}
              </p>
            ) : data.categoryChanges.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("noCategoryChanges")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">{t("byCategory")}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="pb-2 text-start font-medium">
                        {t("category")}
                      </th>
                      {data.squads.map((squad) => (
                        <th
                          key={squad.id}
                          scope="col"
                          className="pb-2 text-end font-medium"
                        >
                          {squad.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.categories.map((category) => (
                      <tr key={category.id} className="border-t">
                        <th
                          scope="row"
                          className="py-2 text-start font-normal text-muted-foreground"
                        >
                          {category.name}
                        </th>
                        {data.squads.map((squad) => {
                          const row = changesBySquadCategory.get(
                            `${squad.id}:${category.id}`,
                          );

                          return (
                            <td key={squad.id} className="py-2 text-end">
                              {row === undefined ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                <span
                                  className={
                                    row.average > 0
                                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                                      : row.average < 0
                                        ? "font-medium text-destructive"
                                        : "font-medium"
                                  }
                                >
                                  {change(row.average)}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-semibold">{t("review")}</h2>
              <p className="text-sm text-muted-foreground">{t("reviewNote")}</p>
            </div>
            {data.review.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noReview")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.review.map((flag) => (
                  <li key={flag.playerId}>
                    <Link
                      href={`/players/${flag.playerId}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 transition-colors hover:border-ring hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="font-medium">{flag.name}</span>
                      <span className="flex flex-wrap gap-2 text-xs">
                        {flag.reasons.includes("attendance") ? (
                          <span className="rounded-full border border-destructive/40 px-2 py-0.5 text-destructive">
                            {t("reasonAttendance", {
                              rate: percent(flag.attendance.rate ?? 0),
                            })}
                          </span>
                        ) : null}
                        {flag.reasons.includes("ratings") ? (
                          <span className="rounded-full border border-destructive/40 px-2 py-0.5 text-destructive">
                            {t("reasonRatings", {
                              drop: format.number(flag.drop, {
                                maximumFractionDigits: 1,
                              }),
                            })}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">{t("coaches")}</h2>
            {data.coaches.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noCoaches")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.coaches.map((coach) => (
                  <li
                    key={coach.coachId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"
                  >
                    <span className="flex flex-col">
                      <span className="font-medium">{coach.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {coach.squads.length === 0
                          ? t("noSquads")
                          : coach.squads.join(" · ")}
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <span className="text-muted-foreground">
                        {t("lastPractice")}{" "}
                        <span className="text-foreground">
                          {coach.lastPractice === null
                            ? t("never")
                            : date(coach.lastPractice)}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {t("lastRating")}{" "}
                        <span className="text-foreground">
                          {coach.lastRating === null
                            ? t("never")
                            : date(coach.lastRating)}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {t("recordedMatches", { count: coach.matches })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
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
      <dd className="font-heading text-2xl font-semibold">{value ?? "—"}</dd>
      {value === null && note ? (
        <p className="text-xs text-muted-foreground">{note}</p>
      ) : null}
    </div>
  );
}
