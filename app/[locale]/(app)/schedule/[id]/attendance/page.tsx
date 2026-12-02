import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { dayKey } from "@/features/schedule/calendar";
import { attendanceStatuses } from "@/features/practice/schemas";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { AttendanceForm, type RosterEntry } from "./attendance-form";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

type MembershipRow = {
  player_id: string;
  players: {
    id: string;
    full_name: string;
    jersey_number: number | null;
  } | null;
};

const isStatus = (
  value: string,
): value is (typeof attendanceStatuses)[number] =>
  attendanceStatuses.includes(value as (typeof attendanceStatuses)[number]);

export default async function AttendancePage({ params }: Props) {
  const { locale, id } = await params;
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

  if (profile?.role !== "director" && profile?.role !== "coach") {
    return redirect({ href: "/schedule", locale });
  }

  const { data: event } = await supabase
    .from("events")
    .select(
      "id, type, starts_at, squad_id, squads(name), practice_plans(name)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const t = await getTranslations("Schedule");
  const format = await getFormatter();

  const eventDate = dayKey(new Date(event.starts_at));
  const [{ data: memberships }, { data: records }] = await Promise.all([
    supabase
      .from("squad_memberships")
      .select("player_id, players(id, full_name, jersey_number)")
      .eq("squad_id", event.squad_id)
      .lte("start_date", eventDate)
      .or(`end_date.is.null,end_date.gte.${eventDate}`),
    supabase.from("attendance").select("player_id, status").eq("event_id", id),
  ]);

  const recorded = new Map(
    (records ?? []).map((record) => [record.player_id, record.status]),
  );

  const roster: RosterEntry[] = ((memberships ?? []) as unknown as MembershipRow[])
    .flatMap((membership) =>
      membership.players
        ? [
            {
              id: membership.players.id,
              name: membership.players.full_name,
              jersey: membership.players.jersey_number,
              status: isStatus(recorded.get(membership.player_id) ?? "")
                ? (recorded.get(membership.player_id) as RosterEntry["status"])
                : ("present" as const),
            },
          ]
        : [],
    )
    .sort(
      (a, b) =>
        (a.jersey ?? 99) - (b.jersey ?? 99) || a.name.localeCompare(b.name),
    );

  const heading = `${format.dateTime(new Date(event.starts_at), {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  })} · ${event.squads?.name ?? ""}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("attendanceTitle")}
        description={heading}
        back={{ href: "/schedule", label: t("back") }}
      />

      {event.type !== "practice" ? (
        <p className="text-sm text-muted-foreground">
          {t("attendanceOnlyPractices")}
        </p>
      ) : roster.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("attendanceEmpty")}</p>
      ) : (
        <AttendanceForm eventId={event.id} roster={roster} />
      )}

      <div className="flex flex-wrap gap-4 text-sm">
        {event.practice_plans?.name ? (
          <span className="text-muted-foreground">
            {t("plan")}: {event.practice_plans.name}
          </span>
        ) : null}
        <Link
          href={`/schedule/${event.id}/edit`}
          className="text-muted-foreground hover:text-foreground"
        >
          {t("edit")}
        </Link>
      </div>
    </div>
  );
}
