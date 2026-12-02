import { describe, expect, it } from "vitest";

import {
  durationBucket,
  filterDrills,
  groupPlanItems,
  movePlanItem,
  nextSortOrder,
  planTotalMinutes,
  type PlannedItem,
} from "@/features/practice/plan";

const item = (
  id: string,
  block: PlannedItem["block"],
  sortOrder: number,
  durationMin: number,
): PlannedItem => ({ id, block, sortOrder, durationMin });

const order = (items: readonly PlannedItem[]) =>
  groupPlanItems(items).flatMap((group) =>
    group.items.map((entry) => `${group.block}:${entry.id}`),
  );

describe("practice plan totals", () => {
  it("adds up every drill in the plan", () => {
    const items = [
      item("a", "warm_up", 0, 12),
      item("b", "technical", 0, 18),
      item("c", "game", 0, 25),
      item("d", "cool_down", 0, 5),
    ];

    expect(planTotalMinutes(items)).toBe(60);
  });

  it("counts an empty plan as no time", () => {
    expect(planTotalMinutes([])).toBe(0);
  });
});

describe("plan blocks", () => {
  it("keeps the four blocks in session order and hides empty ones", () => {
    const groups = groupPlanItems([
      item("game", "game", 0, 20),
      item("warm", "warm_up", 0, 10),
    ]);

    expect(groups.map((group) => group.block)).toEqual(["warm_up", "game"]);
  });

  it("orders each block by its sort order", () => {
    const items = [
      item("third", "technical", 2, 10),
      item("first", "technical", 0, 10),
      item("second", "technical", 1, 10),
    ];

    expect(order(items)).toEqual([
      "technical:first",
      "technical:second",
      "technical:third",
    ]);
  });

  it("adds up the minutes of each block", () => {
    const groups = groupPlanItems([
      item("a", "warm_up", 0, 10),
      item("b", "warm_up", 1, 15),
      item("c", "game", 0, 20),
    ]);

    expect(groups.map((group) => group.minutes)).toEqual([25, 20]);
  });

  it("leaves the input untouched", () => {
    const items = [
      item("b", "technical", 1, 10),
      item("a", "technical", 0, 10),
    ];
    const before = items.map((entry) => entry.id);

    groupPlanItems(items);

    expect(items.map((entry) => entry.id)).toEqual(before);
  });
});

describe("plan ordering", () => {
  it("puts the first drill of a block at zero", () => {
    expect(nextSortOrder([], "warm_up")).toBe(0);
  });

  it("puts the next drill after the last one in its block", () => {
    const items = [
      item("a", "warm_up", 0, 10),
      item("b", "warm_up", 3, 10),
      item("c", "game", 7, 10),
    ];

    expect(nextSortOrder(items, "warm_up")).toBe(4);
  });

  it("moves a drill up inside its block", () => {
    const items = [
      item("a", "technical", 0, 10),
      item("b", "technical", 1, 10),
    ];

    expect(order(movePlanItem(items, "b", "up"))).toEqual([
      "technical:b",
      "technical:a",
    ]);
  });

  it("moves a drill down inside its block", () => {
    const items = [
      item("a", "technical", 0, 10),
      item("b", "technical", 1, 10),
    ];

    expect(order(movePlanItem(items, "a", "down"))).toEqual([
      "technical:b",
      "technical:a",
    ]);
  });

  it("leaves the first drill of a block where it is", () => {
    const items = [
      item("a", "technical", 0, 10),
      item("b", "technical", 1, 10),
    ];

    expect(order(movePlanItem(items, "a", "up"))).toEqual([
      "technical:a",
      "technical:b",
    ]);
  });

  it("leaves the last drill of a block where it is", () => {
    const items = [
      item("a", "technical", 0, 10),
      item("b", "technical", 1, 10),
      item("c", "game", 0, 10),
    ];

    expect(order(movePlanItem(items, "b", "down"))).toEqual([
      "technical:a",
      "technical:b",
      "game:c",
    ]);
  });

  it("never moves a drill across a block", () => {
    const items = [
      item("a", "warm_up", 0, 10),
      item("b", "technical", 0, 10),
    ];

    const moved = movePlanItem(items, "a", "down");

    expect(moved.find((entry) => entry.id === "a")!.block).toBe("warm_up");
    expect(moved.find((entry) => entry.id === "b")!.sortOrder).toBe(0);
  });

  it("ignores a drill that is not in the plan", () => {
    const items = [item("a", "warm_up", 0, 10)];

    expect(order(movePlanItem(items, "missing", "up"))).toEqual(["warm_up:a"]);
  });
});

describe("drill filters", () => {
  const drills = [
    {
      id: "serve",
      name: "Serve to the zone",
      description: "Target practice from the end line.",
      skillFocus: "serve" as const,
      level: "beginner" as const,
      durationMin: 10,
    },
    {
      id: "pass",
      name: "Pass and move",
      description: "Reception under pressure.",
      skillFocus: "reception" as const,
      level: "intermediate" as const,
      durationMin: 20,
    },
    {
      id: "scrimmage",
      name: "Six on six",
      description: "Game play with a scoring rule.",
      skillFocus: "team_play" as const,
      level: "advanced" as const,
      durationMin: 45,
    },
  ];

  const ids = (list: { id: string }[]) => list.map((entry) => entry.id);

  it("returns the whole library when nothing is filtered", () => {
    expect(ids(filterDrills(drills, {}))).toEqual(["serve", "pass", "scrimmage"]);
  });

  it("searches the name and the description, ignoring case", () => {
    expect(ids(filterDrills(drills, { query: "ZONE" }))).toEqual(["serve"]);
    expect(ids(filterDrills(drills, { query: "pressure" }))).toEqual(["pass"]);
  });

  it("filters by skill", () => {
    expect(ids(filterDrills(drills, { skill: "reception" }))).toEqual(["pass"]);
  });

  it("filters by level", () => {
    expect(ids(filterDrills(drills, { level: "advanced" }))).toEqual([
      "scrimmage",
    ]);
  });

  it("filters by duration bucket", () => {
    expect(ids(filterDrills(drills, { duration: "short" }))).toEqual(["serve"]);
    expect(ids(filterDrills(drills, { duration: "medium" }))).toEqual(["pass"]);
    expect(ids(filterDrills(drills, { duration: "long" }))).toEqual([
      "scrimmage",
    ]);
  });

  it("combines every filter", () => {
    expect(
      ids(filterDrills(drills, { query: "pass", level: "intermediate" })),
    ).toEqual(["pass"]);
    expect(
      ids(filterDrills(drills, { query: "pass", level: "advanced" })),
    ).toEqual([]);
  });

  it("sorts a duration into its bucket at the boundaries", () => {
    expect(durationBucket(15)).toBe("short");
    expect(durationBucket(16)).toBe("medium");
    expect(durationBucket(30)).toBe("medium");
    expect(durationBucket(31)).toBe("long");
  });
});
