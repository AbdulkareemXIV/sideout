import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { localDateTimeValue, riyadhInstant } from "@/features/schedule/calendar";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { EventForm } from "../schedule-forms";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function NewEventPage({ params }: Props) {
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

  if (profile?.role !== "director" && profile?.role !== "coach") {
    return redirect({ href: "/schedule", locale });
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

  const now = new Date();
  const start = riyadhInstant(
    `${localDateTimeValue(
      new Date(now.getTime() + 3_600_000).toISOString(),
    ).slice(0, 13)}:00`,
  )!;
  const defaults = {
    startsAt: localDateTimeValue(start.toISOString()),
    endsAt: localDateTimeValue(
      new Date(start.getTime() + 90 * 60_000).toISOString(),
    ),
  };

  const t = await getTranslations("Schedule");
  const common = await getTranslations("Common");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("newEvent")}
        description={t("newEventHint")}
        back={{ href: "/schedule", label: t("back") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[{ label: t("title"), href: "/schedule" }, { label: t("newEvent") }]}
      />

      {(squads ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noSquads")}</p>
      ) : (
        <EventForm
          squads={squads ?? []}
          courts={courts ?? []}
          plans={(plans ?? []).map((plan) => ({
            id: plan.id,
            name: plan.name,
            squadId: plan.squad_id,
          }))}
          defaults={defaults}
        />
      )}

      <Link
        href="/schedule"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        {t("back")}
      </Link>
    </div>
  );
}
