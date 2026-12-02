import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";

import { redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { NewRubricCategory, RubricCategoryCard } from "./rubric-forms";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function RubricPage({ params }: Props) {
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
    return redirect({ href: "/", locale });
  }

  const { data: categories } = await supabase
    .from("rubric_categories")
    .select("id, name, description, level_descriptions, sort_order")
    .order("sort_order")
    .order("name");

  const t = await getTranslations("Rubric");
  const tAcademy = await getTranslations("Academy");
  const common = await getTranslations("Common");

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        back={{ href: "/academy", label: t("back") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: tAcademy("title"), href: "/academy" },
          { label: t("title") },
        ]}
      />

      <section className="flex flex-col gap-3">
        {(categories ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {(categories ?? []).map((category) => (
              <RubricCategoryCard
                key={category.id}
                category={{
                  id: category.id,
                  name: category.name,
                  description: category.description,
                  levels: (category.level_descriptions ?? {}) as Record<
                    string,
                    string
                  >,
                  sortOrder: category.sort_order,
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("add")}</h2>
        <NewRubricCategory />
      </section>
    </div>
  );
}
