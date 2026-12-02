import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { DrillForm } from "../../drill-forms";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function NewDrillPage({ params }: Props) {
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
  const common = await getTranslations("Common");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("newDrill")}
        description={t("drillHint")}
        back={{ href: "/practice", label: t("backToLibrary") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: t("title"), href: "/practice" },
          { label: t("newDrill") },
        ]}
      />

      <DrillForm />
    </div>
  );
}
