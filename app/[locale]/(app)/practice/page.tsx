import { getTranslations } from "next-intl/server";

import { FilterSelect, SearchField } from "@/components/list-filters";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  DRILL_LEVELS,
  DRILL_SKILLS,
  DURATION_BUCKETS,
  filterDrills,
  type DrillFilter,
  type DrillLevel,
  type DrillSkill,
} from "@/features/practice/plan";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    skill?: string;
    level?: string;
    duration?: string;
  }>;
};

function oneOf<T extends string>(values: readonly T[], value?: string): T | null {
  return values.includes(value as T) ? (value as T) : null;
}

export default async function PracticePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { q, skill, level, duration } = await searchParams;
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

  const t = await getTranslations("Practice");
  const { data: drills } = await supabase
    .from("drills")
    .select(
      "id, name, description, skill_focus, level, duration_min, min_players, equipment, media_url, created_by",
    )
    .order("name");

  const filter: DrillFilter = {
    query: q,
    skill: oneOf(DRILL_SKILLS, skill),
    level: oneOf(DRILL_LEVELS, level),
    duration: oneOf(DURATION_BUCKETS, duration),
  };

  const rows = filterDrills(
    (drills ?? []).map((drill) => ({
      ...drill,
      skillFocus: drill.skill_focus as DrillSkill,
      level: drill.level as DrillLevel,
      durationMin: drill.duration_min,
    })),
    filter,
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/practice/plans"
                className={buttonVariants({ variant: "outline" })}
              >
                {t("plans")}
              </Link>
              <Link href="/practice/drills/new" className={buttonVariants()}>
                {t("newDrill")}
              </Link>
            </div>
          ) : undefined
        }
      />

      <section className="flex flex-col gap-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <SearchField
            label={t("search")}
            placeholder={t("searchPlaceholder")}
          />
          <FilterSelect
            param="skill"
            label={t("skill")}
            allLabel={t("allSkills")}
            options={DRILL_SKILLS.map((value) => ({
              value,
              label: t(`skills.${value}`),
            }))}
          />
          <FilterSelect
            param="level"
            label={t("level")}
            allLabel={t("allLevels")}
            options={DRILL_LEVELS.map((value) => ({
              value,
              label: t(`levels.${value}`),
            }))}
          />
          <FilterSelect
            param="duration"
            label={t("duration")}
            allLabel={t("allDurations")}
            options={DURATION_BUCKETS.map((value) => ({
              value,
              label: t(`durationBuckets.${value}`),
            }))}
          />
        </div>

        {(drills ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("emptyLibrary")}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {rows.map((drill) => (
              <li
                key={drill.id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-medium">{drill.name}</h2>
                  <span className="text-xs text-muted-foreground">
                    {t("minutes", { count: drill.duration_min })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                    {t(`skills.${drill.skillFocus}`)}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                    {t(`levels.${drill.level}`)}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                    {t("playersMin", { count: drill.min_players })}
                  </span>
                </div>

                {drill.description ? (
                  <p className="text-sm whitespace-pre-line text-muted-foreground">
                    {drill.description}
                  </p>
                ) : null}

                {drill.equipment ? (
                  <p className="text-xs text-muted-foreground">
                    {t("equipment")}: {drill.equipment}
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap items-center gap-3 pt-1 text-sm">
                  {drill.media_url ? (
                    <a
                      href={drill.media_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {t("openMedia")}
                    </a>
                  ) : null}
                  {role === "director" || drill.created_by === user.id ? (
                    <Link
                      href={`/practice/drills/${drill.id}/edit`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {t("editDrill")}
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
