import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { planTotalMinutes } from "@/features/practice/plan";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { PlanForm } from "../plan-forms";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function PlansPage({ params }: Props) {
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

  const t = await getTranslations("Practice");
  const [{ data: plans }, { data: squads }] = await Promise.all([
    supabase
      .from("practice_plans")
      .select("id, name, squad_id, squads(name), practice_plan_items(duration_min)")
      .order("name"),
    supabase.from("squads").select("id, name").order("name"),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("plans")}
        description={t("plansSubtitle")}
        back={{ href: "/practice", label: t("backToLibrary") }}
      />

      {(squads ?? []).length > 0 ? (
        <PlanForm squads={squads ?? []} />
      ) : (
        <p className="text-sm text-muted-foreground">{t("noSquads")}</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("plans")}</h2>

        {(plans ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noPlans")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(plans ?? []).map((plan) => {
              const items = plan.practice_plan_items ?? [];

              return (
                <li
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={`/practice/plans/${plan.id}`}
                      className="font-medium hover:underline"
                    >
                      {plan.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {plan.squads?.name} ·{" "}
                      {t("itemCount", { count: items.length })} ·{" "}
                      {t("minutes", {
                        count: planTotalMinutes(
                          items.map((item) => ({
                            durationMin: item.duration_min,
                          })),
                        ),
                      })}
                    </span>
                  </div>
                  <Link
                    href={`/practice/plans/${plan.id}`}
                    className="text-sm text-primary hover:underline"
                  >
                    {t("openPlan")}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
