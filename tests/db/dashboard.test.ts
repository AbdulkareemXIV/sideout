import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadDashboard } from "@/features/dashboard/data";

import { createWorld, destroyWorld, type World } from "./harness";

const six = ["a", "b", "c", "d", "e", "f"].map(() => crypto.randomUUID());
const FILLERS = 1100;
const ACES = 50;

describe("director dashboard", () => {
  let world: World;

  beforeAll(async () => {
    world = await createWorld();
    const as = await world.as(world.coachA);

    const { data: lineups, error: lineupError } = await as
      .from("lineups")
      .insert({
        squad_id: world.squadA.id,
        name: "Starting six",
        system: "5-1",
        positions: Object.fromEntries(
          six.map((id, index) => [String(index + 1), id]),
        ),
        setter_ids: [six[0]!],
        receive_formations: {},
        created_by: world.coachA.id,
      })
      .select("id");

    if (lineupError || !lineups) {
      throw lineupError ?? new Error("Could not create the lineup");
    }

    const { data: matches, error: matchError } = await as
      .from("matches")
      .insert({
        squad_id: world.squadA.id,
        lineup_id: lineups[0]!.id,
        opponent_name: "Falcons U16",
        best_of: 3,
        set_points: 25,
        first_serve: "us",
        status: "finished",
        created_by: world.coachA.id,
        ended_at: new Date().toISOString(),
      })
      .select("id");

    if (matchError || !matches) {
      throw matchError ?? new Error("Could not create the match");
    }

    // A log longer than one PostgREST page: fillers first, then the two sets.
    const log = [
      ...Array.from({ length: FILLERS }, () => ({
        type: "stat",
        team: "us",
        playerId: six[0]!,
        action: "reception",
        result: "rated3",
      })),
      ...Array.from({ length: ACES }, () => ({
        type: "stat",
        team: "us",
        playerId: six[0]!,
        action: "serve",
        result: "ace",
      })),
    ];

    for (let index = 0; index < log.length; index += 500) {
      const { error } = await world.admin.from("match_events").insert(
        log.slice(index, index + 500).map((payload, offset) => ({
          match_id: matches[0]!.id,
          seq: index + offset + 1,
          type: payload.type,
          payload,
          created_by: world.coachA.id,
        })),
      );

      if (error) throw error;
    }
  });

  afterAll(async () => {
    await destroyWorld(world);
  });

  it("counts a finished match whose log is longer than one page", async () => {
    const as = await world.as(world.director);
    const data = await loadDashboard(as);

    const squad = data.squads.find((row) => row.id === world.squadA.id);

    expect(squad?.results.won).toBe(1);
    expect(squad?.results.setsWon).toBe(2);
  });
});
