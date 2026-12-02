import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { CourtForm, DeleteCourtButton } from "./court-forms";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function CourtsPage({ params }: Props) {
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

  const { data: courts } = await supabase
    .from("courts")
    .select("id, name")
    .order("name");

  const t = await getTranslations("Courts");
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
        {(courts ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(courts ?? []).map((court) => (
              <li
                key={court.id}
                className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"
              >
                <span className="text-sm font-medium">{court.name}</span>
                <DeleteCourtButton id={court.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("add")}</h2>
        <CourtForm />
      </section>

      <Link
        href="/schedule"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        {t("toSchedule")}
      </Link>
    </div>
  );
}
