import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { localDateTimeValue } from "@/features/schedule/calendar";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { DeleteEventButton, EventForm } from "../../schedule-forms";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditEventPage({ params }: Props) {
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
    .select("id, squad_id, type, court_id, practice_plan_id, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const [{ data: squads }, { data: courts }, { data: plans }] =
    await Promise.all([
      supabase.from("squads").select("id, name").order("name"),
      supabase.from("courts").select("id, name").order("name"),
      supabase
        .from("practice_plans")
        .select("id, name, squad_id")
        .order("name"),
    ]);

  const t = await getTranslations("Schedule");
  const common = await getTranslations("Common");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("editEvent")}
        back={{ href: "/schedule", label: t("back") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: t("title"), href: "/schedule" },
          { label: t("editEvent") },
        ]}
        actions={
          <div className="flex items-center gap-3">
            {event.type === "practice" ? (
              <Link
                href={`/schedule/${event.id}/attendance`}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {t("attendance")}
              </Link>
            ) : null}
            <DeleteEventButton id={event.id} />
          </div>
        }
      />

      <EventForm
        squads={squads ?? []}
        courts={courts ?? []}
        plans={(plans ?? []).map((plan) => ({
          id: plan.id,
          name: plan.name,
          squadId: plan.squad_id,
        }))}
        event={{
          id: event.id,
          squadId: event.squad_id,
          type: event.type as "practice" | "match" | "tournament" | "other",
          courtId: event.court_id,
          practicePlanId: event.practice_plan_id,
          startsAt: localDateTimeValue(event.starts_at),
          endsAt: localDateTimeValue(event.ends_at),
        }}
        defaults={{
          startsAt: localDateTimeValue(event.starts_at),
          endsAt: localDateTimeValue(event.ends_at),
        }}
      />
    </div>
  );
}
