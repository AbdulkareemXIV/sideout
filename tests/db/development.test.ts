import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createWorld, destroyWorld, type World } from "./harness";

const INSUFFICIENT_PRIVILEGE = "42501";

describe("player development", () => {
  let world: World;
  let categoryId: string;
  let coachSessionId: string;
  let sharedNoteId: string;
  let privateNoteId: string;

  beforeAll(async () => {
    world = await createWorld();
  });

  afterAll(async () => {
    if (categoryId) {
      await world.admin.from("rubric_categories").delete().eq("id", categoryId);
    }
    await destroyWorld(world);
  });

  it("lets the director define a rubric category", async () => {
    const as = await world.as(world.director);
    const name = `Serving ${Date.now()}`;

    const { data, error } = await as
      .from("rubric_categories")
      .insert({
        name,
        description: "Jump float and standing serve",
        level_descriptions: { "1": "Learning", "10": "Match-winning" },
        sort_order: 1,
      })
      .select("id, name")
      .single();

    expect(error).toBeNull();
    expect(data?.name).toBe(name);
    categoryId = data!.id;
  });

  it("refuses a coach who defines a rubric category", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("rubric_categories").insert({
      name: `Coach category ${Date.now()}`,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("shows the rubric to every signed-in user", async () => {
    for (const account of [world.coachA, world.playerA]) {
      const as = await world.as(account);
      const { data, error } = await as
        .from("rubric_categories")
        .select("id")
        .eq("id", categoryId);

      expect(error).toBeNull();
      expect(data).toEqual([{ id: categoryId }]);
    }
  });

  it("lets a coach record a rating session for their own player", async () => {
    const as = await world.as(world.coachA);

    const { data, error } = await as
      .from("rating_sessions")
      .insert({
        player_id: world.playerInA.id,
        coach_id: world.coachA.id,
        rated_on: "2026-10-01",
      })
      .select("id")
      .single();

    expect(error).toBeNull();
    coachSessionId = data!.id;
  });

  it("refuses a coach who rates a player outside their squads", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("rating_sessions").insert({
      player_id: world.playerInA.id,
      coach_id: world.coachB.id,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("refuses a player who rates themselves", async () => {
    const as = await world.as(world.playerA);

    const { error } = await as.from("rating_sessions").insert({
      player_id: world.playerInA.id,
      coach_id: world.playerA.id,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("stores a score against a category", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("ratings").insert({
      session_id: coachSessionId,
      category_id: categoryId,
      score: 7,
    });

    expect(error).toBeNull();
  });

  it("rejects a score outside the one to ten scale", async () => {
    const as = await world.as(world.coachA);

    const { error } = await as.from("ratings").insert({
      session_id: coachSessionId,
      category_id: categoryId,
      score: 11,
    });

    expect(error?.code).toBe("23514");
  });

  it("refuses a score added to another coach's session", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("ratings").insert({
      session_id: coachSessionId,
      category_id: categoryId,
      score: 4,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("shows the session to the rating coach, the player and the director", async () => {
    for (const account of [world.coachA, world.playerA, world.director]) {
      const as = await world.as(account);
      const { data } = await as
        .from("rating_sessions")
        .select("id")
        .eq("id", coachSessionId);

      expect(data).toEqual([{ id: coachSessionId }]);
    }
  });

  it("hides the session from a coach of another squad", async () => {
    const as = await world.as(world.coachB);
    const { data } = await as
      .from("rating_sessions")
      .select("id")
      .eq("id", coachSessionId);

    expect(data).toEqual([]);
  });

  it("lets a coach write a shared note and a private note", async () => {
    const as = await world.as(world.coachA);

    const shared = await as
      .from("notes")
      .insert({
        player_id: world.playerInA.id,
        author_id: world.coachA.id,
        visibility: "shared",
        body: "Improved jump serve this month.",
      })
      .select("id")
      .single();

    const priv = await as
      .from("notes")
      .insert({
        player_id: world.playerInA.id,
        author_id: world.coachA.id,
        visibility: "private",
        body: "Needs a confidence talk before the final.",
      })
      .select("id")
      .single();

    expect(shared.error).toBeNull();
    expect(priv.error).toBeNull();
    sharedNoteId = shared.data!.id;
    privateNoteId = priv.data!.id;
  });

  it("shows shared notes to the director and hides private notes from them", async () => {
    const as = await world.as(world.director);
    const { data } = await as
      .from("notes")
      .select("id")
      .eq("player_id", world.playerInA.id);

    expect(data).toEqual([{ id: sharedNoteId }]);
  });

  it("shows the author both of their notes", async () => {
    const as = await world.as(world.coachA);
    const { data } = await as
      .from("notes")
      .select("id")
      .eq("player_id", world.playerInA.id)
      .order("id");

    expect((data ?? []).map((row) => row.id).sort()).toEqual(
      [sharedNoteId, privateNoteId].sort(),
    );
  });

  it("hides coach notes from the player", async () => {
    const as = await world.as(world.playerA);
    const { data } = await as
      .from("notes")
      .select("id")
      .eq("player_id", world.playerInA.id);

    expect(data).toEqual([]);
  });

  it("refuses a note written for a player outside the coach's squads", async () => {
    const as = await world.as(world.coachB);

    const { error } = await as.from("notes").insert({
      player_id: world.playerInA.id,
      author_id: world.coachB.id,
      body: "Not my player.",
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("lets only the author delete a note", async () => {
    const as = await world.as(world.director);
    const { data } = await as
      .from("notes")
      .delete()
      .eq("id", sharedNoteId)
      .select("id");

    expect(data).toEqual([]);
  });

  it("lets the author delete their own note", async () => {
    const as = await world.as(world.coachA);
    const { data } = await as
      .from("notes")
      .delete()
      .eq("id", privateNoteId)
      .select("id");

    expect(data).toEqual([{ id: privateNoteId }]);
  });
});
