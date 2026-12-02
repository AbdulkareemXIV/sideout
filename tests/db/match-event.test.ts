import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createWorld, destroyWorld, type World } from "./harness";

const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

const six = ["a", "b", "c", "d", "e", "f"].map(() => crypto.randomUUID());

const lineup = {
  system: "5-1" as const,
  positions: Object.fromEntries(six.map((id, index) => [String(index + 1), id])),
  setter_ids: [six[0]!],
  receive_formations: {},
};

describe("linking a match to its scheduled fixture", () => {
  let world: World;
  let lineupA: string;
  let matchA: string;
  let practiceA: string;
  let matchB: string;
  let linkedMatchId: string;

  beforeAll(async () => {
    world = await createWorld();

    const asCoachA = await world.as(world.coachA);
    const { data: lineups } = await asCoachA
      .from("lineups")
      .insert({
        ...lineup,
        squad_id: world.squadA.id,
        name: "Starting six",
        created_by: world.coachA.id,
      })
      .select("id");

    lineupA = lineups![0]!.id;

    const { data: events } = await world.admin
      .from("events")
      .insert([
        {
          squad_id: world.squadA.id,
          type: "match",
          starts_at: "2027-02-12T17:00:00Z",
          ends_at: "2027-02-12T19:00:00Z",
          created_by: world.director.id,
        },
        {
          squad_id: world.squadA.id,
          type: "practice",
          starts_at: "2027-02-13T16:00:00Z",
          ends_at: "2027-02-13T18:00:00Z",
          created_by: world.director.id,
        },
        {
          squad_id: world.squadB.id,
          type: "match",
          starts_at: "2027-02-14T17:00:00Z",
          ends_at: "2027-02-14T19:00:00Z",
          created_by: world.director.id,
        },
      ])
      .select("id, squad_id, type");

    const find = (squadId: string, type: string) =>
      events!.find((row) => row.squad_id === squadId && row.type === type)!.id;

    matchA = find(world.squadA.id, "match");
    practiceA = find(world.squadA.id, "practice");
    matchB = find(world.squadB.id, "match");
  });

  afterAll(async () => {
    await destroyWorld(world);
  });

  const start = (eventId: string | null) => ({
    squad_id: world.squadA.id,
    lineup_id: lineupA,
    opponent_name: "Falcons U16",
    event_id: eventId,
    created_by: world.coachA.id,
  });

  it("leaves a match unlinked when no fixture is chosen", async () => {
    const as = await world.as(world.coachA);
    const { error } = await as.from("matches").insert(start(null)).select("id");

    expect(error).toBeNull();
  });

  it("links a match to its own squad's match event", async () => {
    const as = await world.as(world.coachA);
    const { data, error } = await as
      .from("matches")
      .insert(start(matchA))
      .select("id, event_id");

    expect(error).toBeNull();
    expect(data?.[0]?.event_id).toBe(matchA);
    linkedMatchId = data![0]!.id;
  });

  it("refuses another squad's event", async () => {
    const as = await world.as(world.coachA);
    const { error } = await as.from("matches").insert(start(matchB)).select("id");

    expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });

  it("refuses a practice event", async () => {
    const as = await world.as(world.coachA);
    const { error } = await as.from("matches").insert(start(practiceA)).select("id");

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("refuses a second match on the same fixture", async () => {
    const as = await world.as(world.coachA);
    const { error } = await as.from("matches").insert(start(matchA)).select("id");

    expect(error?.code).toBe(UNIQUE_VIOLATION);
  });

  it("keeps the match when its fixture is deleted", async () => {
    await world.admin.from("events").delete().eq("id", matchA);

    const { data } = await world.admin
      .from("matches")
      .select("id, event_id")
      .eq("id", linkedMatchId);

    expect(data).toEqual([{ id: linkedMatchId, event_id: null }]);
  });
});
