import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createWorld, destroyWorld, type World } from "./harness";

const INSUFFICIENT_PRIVILEGE = "42501";
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

describe("practice plans and attendance", () => {
  let world: World;
  let drillId: string;
  let planId: string;
  let planInB: string;
  let eventId: string;
  let matchEventId: string;
  const drillIds: string[] = [];
  const planIds: string[] = [];
  const eventIds: string[] = [];

  const drill = (overrides: Record<string, unknown> = {}) => ({
    name: `Dig circle ${Math.random().toString(36).slice(2, 8)}`,
    skill_focus: "defense",
    level: "intermediate",
    duration_min: 12,
    min_players: 6,
    created_by: world.coachA.id,
    ...overrides,
  });

  const plan = (overrides: Record<string, unknown> = {}) => ({
    squad_id: world.squadA.id,
    name: `Session ${Math.random().toString(36).slice(2, 8)}`,
    created_by: world.coachA.id,
    ...overrides,
  });

  const event = (overrides: Record<string, unknown> = {}) => ({
    squad_id: world.squadA.id,
    type: "practice",
    starts_at: "2027-02-01T16:00:00Z",
    ends_at: "2027-02-01T18:00:00Z",
    created_by: world.coachA.id,
    ...overrides,
  });

  beforeAll(async () => {
    world = await createWorld();
  });

  afterAll(async () => {
    if (eventIds.length > 0) {
      await world.admin.from("events").delete().in("id", eventIds);
    }
    if (planIds.length > 0) {
      await world.admin.from("practice_plans").delete().in("id", planIds);
    }
    if (drillIds.length > 0) {
      await world.admin.from("drills").delete().in("id", drillIds);
    }
    await destroyWorld(world);
  });

  it("lets a coach add a drill to plan with", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("drills")
      .insert(drill())
      .select("id")
      .single();

    expect(error).toBeNull();
    drillId = data!.id;
    drillIds.push(drillId);
  });

  it("lets a coach create a plan for their squad", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("practice_plans")
      .insert(plan())
      .select("id")
      .single();

    expect(error).toBeNull();
    planId = data!.id;
    planIds.push(planId);
  });

  it("refuses a coach who plans another squad", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as
      .from("practice_plans")
      .insert(plan({ created_by: world.coachB.id }));

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("shows a plan to its squad's coaches and the director", async () => {
    const asCoach = await world.as(world.coachA);
    const asOther = await world.as(world.coachB);
    const asDirector = await world.as(world.director);
    const asPlayer = await world.as(world.playerA);

    const { data: mine } = await asCoach
      .from("practice_plans")
      .select("id")
      .eq("id", planId);
    const { data: other } = await asOther
      .from("practice_plans")
      .select("id")
      .eq("id", planId);
    const { data: director } = await asDirector
      .from("practice_plans")
      .select("id")
      .eq("id", planId);
    const { data: player } = await asPlayer
      .from("practice_plans")
      .select("id")
      .eq("id", planId);

    expect(mine).toEqual([{ id: planId }]);
    expect(other).toEqual([]);
    expect(director).toEqual([{ id: planId }]);
    expect(player).toEqual([]);
  });

  it("orders drills into blocks on the plan", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("practice_plan_items").insert([
      { plan_id: planId, drill_id: drillId, block: "warm_up", sort_order: 0, duration_min: 12 },
      { plan_id: planId, drill_id: drillId, block: "technical", sort_order: 1, duration_min: 18 },
    ]);

    expect(error).toBeNull();
  });

  it("refuses an item on another squad's plan", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("practice_plan_items").insert({
      plan_id: planId,
      drill_id: drillId,
      block: "game",
      sort_order: 0,
      duration_min: 10,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("rejects an unknown block", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("practice_plan_items").insert({
      plan_id: planId,
      drill_id: drillId,
      block: "lunch",
      sort_order: 0,
      duration_min: 10,
    });

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("keeps one plan name per squad", async () => {
    const as = await world.as(world.coachA);

    const { data: first } = await world.admin
      .from("practice_plans")
      .select("name")
      .eq("id", planId)
      .single();

    const { error } = await as.from("practice_plans").insert(
      plan({
        name: first!.name.toUpperCase(),
        created_by: world.coachA.id,
      }),
    );

    expect(error?.code).toBe(UNIQUE_VIOLATION);
  });

  it("books the practice the plan runs at", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("events")
      .insert(event())
      .select("id")
      .single();

    expect(error).toBeNull();
    eventId = data!.id;
    eventIds.push(eventId);
  });

  it("links the practice event to the plan", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("events")
      .update({ practice_plan_id: planId })
      .eq("id", eventId)
      .select("practice_plan_id");

    expect(error).toBeNull();
    expect(data).toEqual([{ practice_plan_id: planId }]);
  });

  it("refuses a plan that belongs to another squad", async () => {
    const asB = await world.as(world.coachB);

    const { data } = await asB
      .from("practice_plans")
      .insert(plan({ squad_id: world.squadB.id, created_by: world.coachB.id }))
      .select("id")
      .single();

    planInB = data!.id;
    planIds.push(planInB);

    const as = await world.as(world.coachA);
    const { error } = await as
      .from("events")
      .update({ practice_plan_id: planInB })
      .eq("id", eventId);

    expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });

  it("records attendance for each player at the practice", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("attendance").insert([
      { event_id: eventId, player_id: world.playerInA.id, status: "present", recorded_by: world.coachA.id },
    ]);

    expect(error).toBeNull();
  });

  it("refuses attendance for another squad's practice", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("attendance").insert({
      event_id: eventId,
      player_id: world.playerInB.id,
      status: "present",
      recorded_by: world.coachB.id,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("rejects a second status for the same player at the same practice", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("attendance").insert({
      event_id: eventId,
      player_id: world.playerInA.id,
      status: "late",
      recorded_by: world.coachA.id,
    });

    expect(error?.code).toBe(UNIQUE_VIOLATION);
  });

  it("rejects an unknown attendance status", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("attendance").insert({
      event_id: eventId,
      player_id: world.playerInB.id,
      status: "maybe",
      recorded_by: world.coachA.id,
    });

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("refuses attendance on a match", async () => {
    const as = await world.as(world.coachA);

    const { data: matchEvent } = await as
      .from("events")
      .insert(
        event({
          type: "match",
          starts_at: "2027-02-02T16:00:00Z",
          ends_at: "2027-02-02T18:00:00Z",
        }),
      )
      .select("id")
      .single();

    matchEventId = matchEvent!.id;
    eventIds.push(matchEventId);

    const { error } = await as.from("attendance").insert({
      event_id: matchEventId,
      player_id: world.playerInA.id,
      status: "present",
      recorded_by: world.coachA.id,
    });

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("hides attendance from players", async () => {
    const as = await world.as(world.playerA);

    const { data } = await as
      .from("attendance")
      .select("id")
      .eq("event_id", eventId);

    expect(data).toEqual([]);
  });

  it("drops a deleted drill from the plan", async () => {
    const as = await world.as(world.coachA);

    const { data: spare } = await as
      .from("drills")
      .insert(drill())
      .select("id")
      .single();
    drillIds.push(spare!.id);

    await as.from("practice_plan_items").insert({
      plan_id: planId,
      drill_id: spare!.id,
      block: "cool_down",
      sort_order: 0,
      duration_min: 5,
    });

    const { error } = await as.from("drills").delete().eq("id", spare!.id);
    expect(error).toBeNull();

    const { data: left } = await world.admin
      .from("practice_plan_items")
      .select("id")
      .eq("drill_id", spare!.id);

    expect(left).toEqual([]);
  });

  it("unlinks a deleted plan from its practice", async () => {
    const as = await world.as(world.coachA);

    const { data: spare } = await as
      .from("practice_plans")
      .insert(plan())
      .select("id")
      .single();
    planIds.push(spare!.id);

    await as
      .from("events")
      .update({ practice_plan_id: spare!.id })
      .eq("id", eventId);

    const { error } = await as
      .from("practice_plans")
      .delete()
      .eq("id", spare!.id);

    expect(error).toBeNull();

    const { data: event } = await world.admin
      .from("events")
      .select("practice_plan_id")
      .eq("id", eventId)
      .single();

    expect(event!.practice_plan_id).toBeNull();
  });
});
