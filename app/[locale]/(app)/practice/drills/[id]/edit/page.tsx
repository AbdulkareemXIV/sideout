import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import { DeleteDrillButton, DrillForm } from "../../../drill-forms";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditDrillPage({ params }: Props) {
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

  const { data: drill } = await supabase
    .from("drills")
    .select(
      "id, name, description, skill_focus, level, duration_min, min_players, equipment, media_url, created_by",
    )
    .eq("id", id)
    .maybeSingle();

  if (!drill) {
    notFound();
  }

  const canEdit = profile?.role === "director" || drill.created_by === user.id;

  if (!canEdit) {
    return redirect({ href: "/practice", locale });
  }

  const t = await getTranslations("Practice");
  const common = await getTranslations("Common");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("editDrill")}
        description={drill.name}
        back={{ href: "/practice", label: t("backToLibrary") }}
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: t("title"), href: "/practice" },
          { label: drill.name },
        ]}
        actions={<DeleteDrillButton id={drill.id} />}
      />

      <DrillForm
        drill={{
          id: drill.id,
          name: drill.name,
          description: drill.description,
          skillFocus: drill.skill_focus,
          level: drill.level,
          durationMin: drill.duration_min,
          minPlayers: drill.min_players,
          equipment: drill.equipment,
          mediaUrl: drill.media_url,
        }}
      />
    </div>
  );
}
