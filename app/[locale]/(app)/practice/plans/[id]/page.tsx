import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import {
  PLAN_BLOCKS,
  groupPlanItems,
  planTotalMinutes,
  type DrillSkill,
  type PlanBlock,
} from "@/features/practice/plan";
import { redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import {
  AddDrillForm,
  DeletePlanButton,
  PlanItemControls,
  RenamePlanForm,
} from "../../plan-forms";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

type ItemRow = {
  id: string;
  block: string;
  sort_order: number;
  duration_min: number;
  drills: { name: string; skill_focus: string } | null;
};

export default async function PlanPage({ params }: Props) {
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

  const { data: plan } = await supabase
    .from("practice_plans")
    .select("id, name, squad_id, squads(name)")
    .eq("id", id)
    .maybeSingle();

  if (!plan) {
    notFound();
  }

  const [{ data: items }, { data: drills }] = await Promise.all([
    supabase
      .from("practice_plan_items")
      .select(
        "id, block, sort_order, duration_min, drills(name, skill_focus)",
      )
      .eq("plan_id", id),
    supabase.from("drills").select("id, name, duration_min").order("name"),
  ]);

  const t = await getTranslations("Practice");
  const common = await getTranslations("Common");

  const entries = ((items ?? []) as unknown as ItemRow[]).map((row) => ({
    id: row.id,
    block: row.block as PlanBlock,
    sortOrder: row.sort_order,
    durationMin: row.duration_min,
    name: row.drills?.name ?? "",
    skillFocus: row.drills?.skill_focus ?? "",
  }));
  const groups = groupPlanItems(entries);
  const total = planTotalMinutes(entries);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={plan.name}
        description={`${plan.squads?.name ?? ""} · ${t("totalMinutes", {
          count: total,
        })}`}
        back={{ href: "/practice/plans", label: t("plans") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: t("title"), href: "/practice" },
          { label: t("plans"), href: "/practice/plans" },
          { label: plan.name },
        ]}
        actions={<DeletePlanButton id={plan.id} />}
      />

      <RenamePlanForm
        planId={plan.id}
        name={plan.name}
        squadId={plan.squad_id}
      />

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("emptyPlan")}</p>
      ) : null}

      <div className="flex flex-col gap-4">
        {PLAN_BLOCKS.map((block) => {
          const group = groups.find((entry) => entry.block === block);
          const blockItems = group?.items ?? [];

          return (
            <section
              key={block}
              className="flex flex-col gap-2 rounded-xl border bg-card p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">{t(`blocks.${block}`)}</h2>
                <span className="text-xs text-muted-foreground">
                  {t("minutes", { count: group?.minutes ?? 0 })}
                </span>
              </div>

              {blockItems.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {blockItems.map((entry, index) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{entry.name}</span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                          {t(`skills.${entry.skillFocus as DrillSkill}`)}
                        </span>
                      </div>
                      <PlanItemControls
                        itemId={entry.id}
                        durationMin={entry.durationMin}
                        isFirst={index === 0}
                        isLast={index === blockItems.length - 1}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}

              <AddDrillForm
                planId={plan.id}
                block={block}
                drills={drills ?? []}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
