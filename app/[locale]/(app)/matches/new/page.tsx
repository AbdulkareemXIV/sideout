import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

import {
  MatchSetupForm,
  type FixtureOption,
  type LineupOption,
} from "./match-setup-form";

export default async function NewMatchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("Matches");
  const supabase = await createClient();

  const { data: lineups } = await supabase
    .from("lineups")
    .select("id, name, squad_id, squads (name)")
    .order("created_at", { ascending: false });

  const options: LineupOption[] = (lineups ?? []).map((lineup) => ({
    id: lineup.id,
    name: lineup.name,
    squadId: lineup.squad_id,
    squadName: lineup.squads?.name ?? "",
  }));

  // A fixture can only be reported once, so the ones that already have a match
  // are not offered.
  const { data: links } = await supabase
    .from("matches")
    .select("event_id")
    .not("event_id", "is", null);
  const taken = new Set((links ?? []).map((link) => link.event_id));

  const { data: matchEvents } = await supabase
    .from("events")
    .select("id, squad_id, starts_at, courts (name)")
    .eq("type", "match")
    .order("starts_at");

  const fixtures: FixtureOption[] = (matchEvents ?? [])
    .filter((event) => !taken.has(event.id))
    .map((event) => ({
      id: event.id,
      squadId: event.squad_id,
      startsAt: event.starts_at,
      courtName: event.courts?.name ?? null,
    }));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("newTitle")}
        description={t("newDescription")}
        back={{ href: "/matches", label: t("back") }}
      />

      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("needLineup")}</p>
      ) : (
        <MatchSetupForm
          locale={locale}
          lineups={options}
          fixtures={fixtures}
        />
      )}
    </div>
  );
}
