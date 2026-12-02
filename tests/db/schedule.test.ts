import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createWorld, destroyWorld, type World } from "./harness";

const INSUFFICIENT_PRIVILEGE = "42501";
const EXCLUSION_VIOLATION = "23P01";
const CHECK_VIOLATION = "23514";

describe("schedule, courts and announcements", () => {
  let world: World;
  let courtId: string;
  let practiceId: string;

  const event = (overrides: Record<string, unknown>) => ({
    squad_id: world.squadA.id,
    type: "practice",
    starts_at: "2027-01-10T16:00:00Z",
    ends_at: "2027-01-10T18:00:00Z",
    created_by: world.coachA.id,
    ...overrides,
  });

  beforeAll(async () => {
    world = await createWorld();
  });

  afterAll(async () => {
    if (courtId) {
      await world.admin.from("courts").delete().eq("id", courtId);
    }
    await destroyWorld(world);
  });

  it("lets the director define a court", async () => {
    const as = await world.as(world.director);

    const { data, error } = await as
      .from("courts")
      .insert({ name: `Court A ${Date.now()}` })
      .select("id")
      .single();

    expect(error).toBeNull();
    courtId = data!.id;
  });

  it("refuses a coach who defines a court", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as
      .from("courts")
      .insert({ name: `Coach court ${Date.now()}` });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("lets a coach book their squad onto a court", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("events")
      .insert(event({ court_id: courtId }))
      .select("id")
      .single();

    expect(error).toBeNull();
    practiceId = data!.id;
  });

  it("refuses a coach who books another squad", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as
      .from("events")
      .insert(
        event({
          created_by: world.coachB.id,
          starts_at: "2027-01-11T16:00:00Z",
          ends_at: "2027-01-11T18:00:00Z",
        }),
      );

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("refuses an overlapping booking on the same court", async () => {
    const as = await world.as(world.director);

    const { error } = await as.from("events").insert(
      event({
        created_by: world.director.id,
        starts_at: "2027-01-10T17:00:00Z",
        ends_at: "2027-01-10T19:00:00Z",
        court_id: courtId,
      }),
    );

    expect(error?.code).toBe(EXCLUSION_VIOLATION);
  });

  it("allows a booking that starts when the previous one ends", async () => {
    const as = await world.as(world.director);

    const { error } = await as.from("events").insert(
      event({
        created_by: world.director.id,
        starts_at: "2027-01-10T18:00:00Z",
        ends_at: "2027-01-10T20:00:00Z",
        court_id: courtId,
      }),
    );

    expect(error).toBeNull();
  });

  it("allows an away event without a court", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("events").insert(
      event({
        type: "match",
        court_id: null,
        starts_at: "2027-01-12T16:00:00Z",
        ends_at: "2027-01-12T18:00:00Z",
      }),
    );

    expect(error).toBeNull();
  });

  it("refuses an event that ends before it starts", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("events").insert(
      event({
        starts_at: "2027-01-13T18:00:00Z",
        ends_at: "2027-01-13T16:00:00Z",
      }),
    );

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("shows a coach only their own squads' events", async () => {
    const as = await world.as(world.coachB);
    const { data } = await as.from("events").select("id").eq("id", practiceId);

    expect(data).toEqual([]);
  });

  it("shows the player their own squad's events", async () => {
    const as = await world.as(world.playerA);
    const { data } = await as.from("events").select("id").eq("id", practiceId);

    expect(data).toEqual([{ id: practiceId }]);
  });

  it("lets the director post an academy-wide announcement", async () => {
    const as = await world.as(world.director);

    const { error } = await as.from("announcements").insert({
      squad_id: null,
      author_id: world.director.id,
      body: "Season photos on Saturday.",
      pinned: true,
    });

    expect(error).toBeNull();
  });

  it("refuses a coach who posts academy-wide", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("announcements").insert({
      squad_id: null,
      author_id: world.coachA.id,
      body: "Not mine to post.",
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("lets a coach post to their own squad", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("announcements").insert({
      squad_id: world.squadA.id,
      author_id: world.coachA.id,
      body: "Bring your own water bottle.",
    });

    expect(error).toBeNull();
  });

  it("refuses a coach who posts to another squad", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("announcements").insert({
      squad_id: world.squadA.id,
      author_id: world.coachB.id,
      body: "Not my squad.",
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("shows a player academy-wide and own-squad announcements only", async () => {
    const as = await world.as(world.playerA);

    const { data } = await as
      .from("announcements")
      .select("body, squad_id")
      .in("author_id", [world.director.id, world.coachA.id])
      .order("body");

    expect(data).toEqual([
      { body: "Bring your own water bottle.", squad_id: world.squadA.id },
      { body: "Season photos on Saturday.", squad_id: null },
    ]);
  });
});
