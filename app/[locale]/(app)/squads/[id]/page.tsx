import { getTranslations } from "next-intl/server";
import { Volleyball } from "lucide-react";
import { notFound } from "next/navigation";
import { FilterSelect, SearchField } from "@/components/list-filters";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";

import { Link, redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

import {
  AccountControl,
  AddPlayerForm,
  AssignCoachForm,
  MovePlayerForm,
  RemoveCoachForm,
} from "./squad-forms";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ q?: string; position?: string }>;
};

const positions = [
  "outside_hitter",
  "opposite",
  "setter",
  "middle_blocker",
  "libero",
  "defensive_specialist",
] as const;

export default async function SquadPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { q, position } = await searchParams;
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

  const { data: squad } = await supabase
    .from("squads")
    .select("id, name, age_group")
    .eq("id", id)
    .maybeSingle();

  if (!squad) {
    notFound();
  }

  const { data: memberships } = await supabase
    .from("squad_memberships")
    .select("player_id")
    .eq("squad_id", squad.id)
    .is("end_date", null);

  const playerIds = (memberships ?? []).map((row) => row.player_id);

  const { data: players } =
    playerIds.length > 0
      ? await supabase
          .from("players")
          .select(
            "id, full_name, jersey_number, primary_position, dominant_hand, user_id",
          )
          .in("id", playerIds)
          .order("jersey_number")
      : { data: [] };

  const query = (q ?? "").trim().toLowerCase();
  const visiblePlayers = (players ?? []).filter(
    (player) =>
      (!query || player.full_name.toLowerCase().includes(query)) &&
      (!position || player.primary_position === position),
  );

  const { data: assignments } = await supabase
    .from("coach_assignments")
    .select("coach_id")
    .eq("squad_id", squad.id);

  const coachIds = (assignments ?? []).map((row) => row.coach_id);

  const { data: coaches } =
    coachIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, username")
          .in("id", coachIds)
          .order("full_name")
      : { data: [] };

  const isDirector = profile?.role === "director";
  const canManage = isDirector || profile?.role === "coach";

  const { data: assignable } = isDirector
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "coach")
        .order("full_name")
    : { data: [] };

  const { data: otherSquads } = isDirector
    ? await supabase
        .from("squads")
        .select("id, name")
        .neq("id", squad.id)
        .order("age_group")
    : { data: [] };

  const { count: lineupCount } = await supabase
    .from("lineups")
    .select("id", { count: "exact", head: true })
    .eq("squad_id", squad.id);

  const t = await getTranslations("Squad");
  const tSquads = await getTranslations("Squads");
  const common = await getTranslations("Common");
  const unassigned = (assignable ?? []).filter(
    (candidate) => !coachIds.includes(candidate.id),
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={squad.name}
        description={`${squad.age_group} · ${tSquads("players", {
          count: playerIds.length,
        })}`}
        back={{ href: "/squads", label: t("back") }}
        actions={
          <Link
            href={`/squads/${squad.id}/lineups`}
            className={buttonVariants({ className: "gap-2" })}
          >
            <Volleyball aria-hidden="true" />
            {t("lineups")}
            {lineupCount ? (
              <span className="rounded-full bg-primary-foreground/20 px-1.5 text-xs">
                {lineupCount}
              </span>
            ) : null}
          </Link>
        }
        breadcrumbsLabel={common("breadcrumbs")}
        breadcrumbs={[
          { label: tSquads("title"), href: "/squads" },
          { label: squad.name },
        ]}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("roster")}</h2>

        {players && players.length > 0 ? (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
              <SearchField
                label={t("search")}
                placeholder={t("searchPlaceholder")}
              />
            </div>
            <FilterSelect
              param="position"
              label={t("filterPosition")}
              allLabel={t("allPositions")}
              options={positions.map((value) => ({
                value,
                label: t(`positions.${value}`),
              }))}
            />
          </div>
        ) : null}

        {visiblePlayers.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {visiblePlayers.map((player) => (
              <li key={player.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <Link
                      href={`/players/${player.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {player.jersey_number !== null
                        ? `${player.jersey_number} · ${player.full_name}`
                        : player.full_name}
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      {t(`positions.${player.primary_position}`)} ·{" "}
                      {t(`hands.${player.dominant_hand}`)}
                    </span>
                  </div>

                  {isDirector && otherSquads && otherSquads.length > 0 ? (
                    <MovePlayerForm
                      playerId={player.id}
                      playerName={player.full_name}
                      squads={otherSquads}
                    />
                  ) : null}
                </div>

                {canManage ? (
                  <div className="mt-3 border-t pt-3">
                    <AccountControl
                      playerId={player.id}
                      playerName={player.full_name}
                      hasAccount={Boolean(player.user_id)}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : players && players.length > 0 ? (
          <p className="text-sm text-muted-foreground">{t("noResults")}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("emptyRoster")}</p>
        )}

        {canManage ? <AddPlayerForm squadId={squad.id} /> : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("coaches")}</h2>

        {coaches && coaches.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {coaches.map((coach) => (
              <li
                key={coach.id}
                className="flex items-center justify-between gap-2 rounded-lg border p-3"
              >
                <span>
                  {coach.full_name}{" "}
                  <span className="text-sm text-muted-foreground">
                    {coach.username}
                  </span>
                </span>
                {isDirector ? (
                  <RemoveCoachForm
                    squadId={squad.id}
                    coachId={coach.id}
                    coachName={coach.full_name}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noCoaches")}</p>
        )}

        {isDirector && unassigned.length > 0 ? (
          <AssignCoachForm squadId={squad.id} coaches={unassigned} />
        ) : null}
      </section>
    </div>
  );
}
