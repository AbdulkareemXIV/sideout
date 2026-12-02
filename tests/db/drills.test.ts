import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createWorld, destroyWorld, type World } from "./harness";

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

describe("drill library", () => {
  let world: World;
  const created: string[] = [];

  const drill = (overrides: Record<string, unknown> = {}) => ({
    name: `Serve target ${Math.random().toString(36).slice(2, 8)}`,
    description: "Serve into a marked zone.",
    skill_focus: "serve",
    level: "beginner",
    duration_min: 10,
    min_players: 4,
    equipment: "Balls, cones",
    created_by: world.coachA.id,
    ...overrides,
  });

  beforeAll(async () => {
    world = await createWorld();
  });

  afterAll(async () => {
    if (created.length > 0) {
      await world.admin.from("drills").delete().in("id", created);
    }
    await destroyWorld(world);
  });

  it("lets a coach add a drill to the shared library", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("drills")
      .insert(drill())
      .select("id")
      .single();

    expect(error).toBeNull();
    created.push(data!.id);
  });

  it("shows the shared library to every coach", async () => {
    const as = await world.as(world.coachB);

    const { data } = await as.from("drills").select("id").in("id", created);

    expect(data).toHaveLength(1);
  });

  it("lets the author edit their own drill", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("drills")
      .update({ duration_min: 15 })
      .eq("id", created[0]!)
      .select("duration_min");

    expect(error).toBeNull();
    expect(data).toEqual([{ duration_min: 15 }]);
  });

  it("refuses a coach who edits another coach's drill", async () => {
    const as = await world.as(world.coachB);

    const { data, error } = await as
      .from("drills")
      .update({ name: "Taken over" })
      .eq("id", created[0]!)
      .select("id");

    expect(error).toBeNull();
    expect(data).toEqual([]);

    const { data: after } = await world.admin
      .from("drills")
      .select("name")
      .eq("id", created[0]!)
      .single();

    expect(after!.name).not.toBe("Taken over");
  });

  it("lets the director edit any drill", async () => {
    const as = await world.as(world.director);

    const { data, error } = await as
      .from("drills")
      .update({ level: "advanced" })
      .eq("id", created[0]!)
      .select("level");

    expect(error).toBeNull();
    expect(data).toEqual([{ level: "advanced" }]);
  });

  it("refuses a coach who deletes another coach's drill", async () => {
    const as = await world.as(world.coachB);

    const { data } = await as
      .from("drills")
      .delete()
      .eq("id", created[0]!)
      .select("id");

    expect(data).toEqual([]);

    const { data: still } = await world.admin
      .from("drills")
      .select("id")
      .eq("id", created[0]!);

    expect(still).toHaveLength(1);
  });

  it("refuses a player who adds a drill", async () => {
    const as = await world.as(world.playerA);

    const { error } = await as
      .from("drills")
      .insert(drill({ created_by: world.playerA.id }));

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("rejects an unknown skill focus", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as
      .from("drills")
      .insert(drill({ skill_focus: "juggling" }));

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("rejects an unknown level", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as
      .from("drills")
      .insert(drill({ level: "expert" }));

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("rejects a drill with no duration", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as
      .from("drills")
      .insert(drill({ duration_min: 0 }));

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("rejects a media link that is not a web address", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as
      .from("drills")
      .insert(drill({ media_url: "not a link" }));

    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("hides the library from signed-out visitors", async () => {
    const { data } = await world.anonymous
      .from("drills")
      .select("id")
      .in("id", created);

    expect(data).toEqual([]);
  });

  it("lets the director delete any drill", async () => {
    const as = await world.as(world.director);

    const { data, error } = await as
      .from("drills")
      .delete()
      .eq("id", created[0]!)
      .select("id");

    expect(error).toBeNull();
    expect(data).toEqual([{ id: created[0] }]);
  });
});
