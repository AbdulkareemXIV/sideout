"use client";

import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { startMatch, type MatchActionResult } from "@/features/match/actions";

export type LineupOption = {
  id: string;
  name: string;
  squadId: string;
  squadName: string;
};

export type FixtureOption = {
  id: string;
  squadId: string;
  startsAt: string;
  courtName: string | null;
};

const START_ERRORS: Record<
  NonNullable<MatchActionResult["error"]>,
  | "startFailed"
  | "startForbidden"
  | "startInvalid"
  | "startNotReady"
  | "startEventTaken"
> = {
  forbidden: "startForbidden",
  invalidInput: "startInvalid",
  notReady: "startNotReady",
  eventTaken: "startEventTaken",
  failed: "startFailed",
};

export function MatchSetupForm({
  locale,
  lineups,
  fixtures,
}: {
  locale: string;
  lineups: LineupOption[];
  fixtures: FixtureOption[];
}) {
  const t = useTranslations("Matches");
  const format = useFormatter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ourLineup, setOurLineup] = useState(lineups[0]?.id ?? "");
  const [opponentMode, setOpponentMode] = useState<"lineup" | "outside">(
    lineups[1] ? "lineup" : "outside",
  );
  const [opponentLineup, setOpponentLineup] = useState(lineups[1]?.id ?? "");
  const [opponentName, setOpponentName] = useState("");
  const [eventChoice, setEventChoice] = useState<string | null>(null);
  const [bestOf, setBestOf] = useState<3 | 5>(3);
  const [setPoints, setSetPoints] = useState(25);
  const [firstServe, setFirstServe] = useState<"us" | "them">("us");

  const outside = opponentMode === "outside";
  const sameLineup = !outside && ourLineup === opponentLineup;
  const missingName = outside && opponentName.trim() === "";
  const missingOpponent = !outside && !opponentLineup;

  const squadId = lineups.find((lineup) => lineup.id === ourLineup)?.squadId;
  const squadFixtures = fixtures.filter(
    (fixture) => fixture.squadId === squadId,
  );

  // One fixture for this squad is the obvious choice; anything else waits for the coach.
  const chosen =
    eventChoice === null
      ? (squadFixtures.length === 1 ? squadFixtures[0]!.id : "")
      : squadFixtures.some((fixture) => fixture.id === eventChoice)
        ? eventChoice
        : "";

  const fixtureLabel = (fixture: FixtureOption) => {
    const slot = format.dateTime(new Date(fixture.startsAt), {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    return fixture.courtName ? `${slot} · ${fixture.courtName}` : slot;
  };

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await startMatch({
        locale,
        lineupId: ourLineup,
        ...(outside
          ? { opponentName: opponentName.trim() }
          : { opponentLineupId: opponentLineup }),
        ...(chosen ? { eventId: chosen } : {}),
        bestOf,
        setPoints,
        firstServe,
      });

      if (result.error) setError(t(START_ERRORS[result.error]));
    });
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">{t("ourLineup")}</span>
        <select
          className="h-9 rounded-lg border bg-background px-2"
          value={ourLineup}
          onChange={(event) => setOurLineup(event.target.value)}
          required
        >
          {lineups.map((lineup) => (
            <option key={lineup.id} value={lineup.id}>
              {lineup.squadName} · {lineup.name}
            </option>
          ))}
        </select>
      </label>

      {squadFixtures.length > 0 ? (
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("scheduledMatch")}</span>
          <select
            className="h-9 rounded-lg border bg-background px-2"
            value={chosen}
            onChange={(event) => setEventChoice(event.target.value)}
          >
            <option value="">{t("noScheduledMatch")}</option>
            {squadFixtures.map((fixture) => (
              <option key={fixture.id} value={fixture.id}>
                {fixtureLabel(fixture)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">{t("opponent")}</legend>

        <div className="flex flex-wrap gap-4 text-sm">
          {lineups.length > 1 ? (
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="opponentMode"
                value="lineup"
                checked={opponentMode === "lineup"}
                onChange={() => setOpponentMode("lineup")}
              />
              {t("opponentSquad")}
            </label>
          ) : null}
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="opponentMode"
              value="outside"
              checked={outside}
              onChange={() => setOpponentMode("outside")}
            />
            {t("opponentOutside")}
          </label>
        </div>

        {outside ? (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("opponentName")}</span>
            <input
              className="h-9 rounded-lg border bg-background px-2"
              value={opponentName}
              onChange={(event) => setOpponentName(event.target.value)}
              placeholder={t("opponentNamePlaceholder")}
              maxLength={80}
              required
            />
          </label>
        ) : (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("opponentLineup")}</span>
            <select
              className="h-9 rounded-lg border bg-background px-2"
              value={opponentLineup}
              onChange={(event) => setOpponentLineup(event.target.value)}
              required
            >
              {lineups.map((lineup) => (
                <option key={lineup.id} value={lineup.id}>
                  {lineup.squadName} · {lineup.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("bestOf")}</span>
          <select
            className="h-9 rounded-lg border bg-background px-2"
            value={bestOf}
            onChange={(event) => setBestOf(Number(event.target.value) as 3 | 5)}
          >
            <option value={3}>{t("bestOfThree")}</option>
            <option value={5}>{t("bestOfFive")}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("setPoints")}</span>
          <input
            type="number"
            min={5}
            max={30}
            className="h-9 w-24 rounded-lg border bg-background px-2"
            value={setPoints}
            onChange={(event) => setSetPoints(Number(event.target.value))}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("firstServe")}</span>
          <select
            className="h-9 rounded-lg border bg-background px-2"
            value={firstServe}
            onChange={(event) => setFirstServe(event.target.value as "us" | "them")}
          >
            <option value="us">{t("us")}</option>
            <option value="them">{t("them")}</option>
          </select>
        </label>
      </div>

      {sameLineup ? (
        <p className="text-sm text-destructive">{t("sameLineup")}</p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Button
        type="submit"
        disabled={
          pending || sameLineup || missingName || missingOpponent || !ourLineup
        }
      >
        {pending ? t("starting") : t("start")}
      </Button>
    </form>
  );
}
