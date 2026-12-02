import { ChevronLeft, ChevronRight } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  dayKey,
  eventDays,
  eventsByDay,
  groupByDay,
  listDay,
  monthGrid,
  rangeInstants,
  shiftKey,
  shiftMonth,
  weekDays,
} from "@/features/schedule/calendar";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AnnouncementForm, DeleteAnnouncementButton } from "./schedule-forms";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string; date?: string; squad?: string }>;
};

type EventRow = {
  id: string;
  squad_id: string;
  type: "practice" | "match" | "tournament" | "other";
  court_id: string | null;
  starts_at: string;
  ends_at: string;
  squads: { name: string } | null;
  courts: { name: string } | null;
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export default async function SchedulePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { view, date, squad } = await searchParams;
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

  const role = profile?.role ?? "player";
  const canManage = role === "director" || role === "coach";

  const t = await getTranslations("Schedule");
  const format = await getFormatter();

  const { data: squads } = await supabase
    .from("squads")
    .select("id, name")
    .order("name");

  const activeView = view === "week" || view === "list" ? view : "month";
  const today = dayKey(new Date());
  const anchor = date && DATE_KEY.test(date) ? date : today;
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7));
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;

  const days =
    activeView === "month"
      ? monthGrid(year, month - 1)
      : activeView === "week"
        ? weekDays(anchor)
        : [];

  let eventsQuery = supabase
    .from("events")
    .select(
      "id, squad_id, type, court_id, starts_at, ends_at, squads(name), courts(name)",
    )
    .order("starts_at");

  if (activeView === "list") {
    // Overlap, not start time: an event already running is still worth listing.
    eventsQuery = eventsQuery
      .gte("ends_at", rangeInstants([today]).from.toISOString())
      .limit(60);
  } else {
    // Overlap, not start time: an event that began before the window but runs into it
    // still has to appear.
    const range = rangeInstants(days);
    eventsQuery = eventsQuery
      .lte("starts_at", range.to.toISOString())
      .gte("ends_at", range.from.toISOString());
  }

  if (squad) {
    eventsQuery = eventsQuery.eq("squad_id", squad);
  }

  const { data: events } = await eventsQuery;
  const rows = (events ?? []) as unknown as EventRow[];
  const byDay = eventsByDay(rows, days);

  // A scheduled match may already have its report, so the row can point straight at it.
  const { data: matchLinks } = await supabase
    .from("matches")
    .select("id, event_id")
    .not("event_id", "is", null);
  const matchByEvent = new Map(
    (matchLinks ?? []).map((link) => [link.event_id, link.id]),
  );

  const { data: announcements } = await supabase
    .from("announcements")
    .select("id, body, pinned, squad_id, author_id, created_at, squads(name)")
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(8);

  const atNoon = (key: string) => new Date(`${key}T12:00:00+03:00`);
  const time = (instant: string) =>
    format.dateTime(new Date(instant), { hour: "2-digit", minute: "2-digit" });
  const dayAndTime = (instant: string) =>
    format.dateTime(new Date(instant), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const link = (
    nextView: string,
    nextDate: string,
    nextSquad: string | undefined,
  ) => ({
    pathname: "/schedule" as const,
    query: {
      view: nextView,
      date: nextDate,
      ...(nextSquad ? { squad: nextSquad } : {}),
    },
  });

  const views = [
    { key: "month", label: t("views.month") },
    { key: "week", label: t("views.week") },
    { key: "list", label: t("views.list") },
  ];

  const monthStep = (delta: number) => {
    const next = shiftMonth(year, month - 1, delta);
    return `${next.year}-${String(next.monthIndex + 1).padStart(2, "0")}-01`;
  };

  const step = activeView === "week" ? shiftKey(anchor, 7) : monthStep(1);
  const back = activeView === "week" ? shiftKey(anchor, -7) : monthStep(-1);

  const heading =
    activeView === "month"
      ? format.dateTime(atNoon(anchor), { month: "long", year: "numeric" })
      : activeView === "week"
        ? `${format.dateTime(atNoon(days[0] ?? anchor), {
            day: "numeric",
            month: "short",
          })} – ${format.dateTime(atNoon(days.at(-1) ?? anchor), {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}`
        : t("views.list");

  const weekdayLabels = weekDays(today).map((day) =>
    format.dateTime(atNoon(day), { weekday: "short" }),
  );

  const eventTitle = (event: EventRow) => {
    const parts = [
      `${dayAndTime(event.starts_at)} – ${dayAndTime(event.ends_at)}`,
      event.squads?.name ?? "",
      event.courts?.name ?? "",
      t(`types.${event.type}`),
    ];

    return parts.filter(Boolean).join(" · ");
  };

  const eventChip = (event: EventRow, startsHere: boolean) => {
    const label = startsHere
      ? `${time(event.starts_at)} ${event.squads?.name ?? ""}`
      : `${event.squads?.name ?? ""} · ${t("continues")}`;

    if (!canManage) {
      return (
        <span
          title={eventTitle(event)}
          className="block truncate rounded border bg-background px-1.5 py-1 text-xs"
        >
          {label}
        </span>
      );
    }

    return (
      <Link
        href={`/schedule/${event.id}/edit`}
        title={eventTitle(event)}
        className="block truncate rounded border bg-background px-1.5 py-1 text-xs hover:border-primary"
      >
        {label}
      </Link>
    );
  };

  const reportLink = (event: EventRow, className: string) => {
    const matchId = matchByEvent.get(event.id);

    if (!matchId) return null;

    return (
      <Link href={`/matches/${matchId}`} className={className}>
        {t("report")}
      </Link>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          canManage ? (
            <Link href="/schedule/new" className={buttonVariants({ size: "lg" })}>
              {t("newEvent")}
            </Link>
          ) : undefined
        }
      />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg border p-1">
            {views.map((entry) => (
              <Link
                key={entry.key}
                href={link(entry.key, anchor, squad)}
                aria-current={entry.key === activeView ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  entry.key === activeView
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {entry.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={link(activeView, back, squad)}
              aria-label={t("previous")}
              className="inline-flex size-9 items-center justify-center rounded-md border hover:bg-muted"
            >
              <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
            </Link>
            <span className="min-w-40 text-center text-sm font-medium">
              {heading}
            </span>
            <Link
              href={link(activeView, step, squad)}
              aria-label={t("next")}
              className="inline-flex size-9 items-center justify-center rounded-md border hover:bg-muted"
            >
              <ChevronRight
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("squadFilter")}</span>
          <Link
            href={link(activeView, anchor, undefined)}
            aria-current={!squad ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1",
              !squad ? "border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {t("allSquads")}
          </Link>
          {(squads ?? []).map((entry) => (
            <Link
              key={entry.id}
              href={link(activeView, anchor, entry.id)}
              aria-current={squad === entry.id ? "page" : undefined}
              className={cn(
                "rounded-full border px-3 py-1",
                squad === entry.id
                  ? "border-primary text-primary"
                  : "text-muted-foreground",
              )}
            >
              {entry.name}
            </Link>
          ))}
        </div>

        {activeView === "list" ? (
          rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <div className="flex flex-col gap-6">
              {groupByDay(rows, undefined, (event) =>
                listDay(event.starts_at, today),
              ).map((group) => (
                <section key={group.key} className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold text-muted-foreground">
                    {format.dateTime(atNoon(group.key), {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {group.items.map((event) => {
                      const span = eventDays(event.starts_at, event.ends_at);

                      return (
                        <li
                          key={event.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium">
                              {span.length > 1
                                ? `${dayAndTime(event.starts_at)} – ${dayAndTime(event.ends_at)}`
                                : `${time(event.starts_at)}–${time(event.ends_at)}`}{" "}
                              · {event.squads?.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {t(`types.${event.type}`)}
                              {event.courts?.name ? ` · ${event.courts.name}` : ""}
                            </span>
                          </div>
                          {canManage ? (
                            <div className="flex flex-wrap items-center gap-3">
                              {event.type === "practice" ? (
                                <Link
                                  href={`/schedule/${event.id}/attendance`}
                                  className="text-sm text-muted-foreground hover:text-foreground"
                                >
                                  {t("attendance")}
                                </Link>
                              ) : null}
                              {reportLink(
                                event,
                                "text-sm text-muted-foreground hover:text-foreground",
                              )}
                              <Link
                                href={`/schedule/${event.id}/edit`}
                                className="text-sm text-primary hover:underline"
                              >
                                {t("edit")}
                              </Link>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )
        ) : (
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="grid grid-cols-7 border-b bg-muted/40">
              {weekdayLabels.map((label, index) => (
                <div
                  key={`${label}-${index}`}
                  className="px-2 py-2 text-xs font-medium text-muted-foreground"
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const entries = byDay.get(day) ?? [];
                const outside = !day.startsWith(monthPrefix);

                return (
                  <div
                    key={day}
                    className={cn(
                      "flex min-h-24 flex-col gap-1 border-e border-b p-1.5 [&:nth-child(7n)]:border-e-0",
                      outside && "bg-muted/30",
                    )}
                  >
                    <span
                      className={cn(
                        "text-xs",
                        day === today
                          ? "font-semibold text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {format.dateTime(atNoon(day), { day: "numeric" })}
                    </span>
                    <ul className="flex flex-col gap-1">
                      {entries.map(({ item: event, startsHere }) => (
                        <li key={event.id} className="flex flex-col gap-0.5">
                          {eventChip(event, startsHere)}
                          {startsHere
                            ? reportLink(
                                event,
                                "px-1.5 text-[11px] text-primary hover:underline",
                              )
                            : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("announcements")}</h2>

        {(announcements ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("noAnnouncements")}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(announcements ?? []).map((announcement) => (
              <li
                key={announcement.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-col gap-1">
                  <p className="text-sm whitespace-pre-line">
                    {announcement.body}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {announcement.squads?.name ?? t("everyone")} ·{" "}
                    {format.relativeTime(
                      new Date(announcement.created_at),
                      new Date(),
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {announcement.pinned ? (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      {t("pinned")}
                    </span>
                  ) : null}
                  {role === "director" ||
                  announcement.author_id === user.id ? (
                    <DeleteAnnouncementButton id={announcement.id} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        {canManage ? (
          <AnnouncementForm
            squads={squads ?? []}
            allowAcademyWide={role === "director"}
          />
        ) : null}
      </section>
    </div>
  );
}
