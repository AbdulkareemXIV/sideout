import { describe, expect, it } from "vitest";

import { matchState, type MatchConfig } from "@/features/match/engine";

import {
  buildAttendance,
  buildMatchLog,
  buildRatingSessions,
  type SeedMatchPlan,
} from "../../supabase/seed/history";

const starters = ["p1", "p2", "p3", "p4", "p5", "p6"];

const plan = (over: Partial<SeedMatchPlan> = {}): SeedMatchPlan => ({
  lineupId: "lineup-1",
  bestOf: 3,
  setPoints: 25,
  firstServe: "us",
  sets: [
    [25, 20],
    [20, 25],
    [15, 12],
  ],
  starters,
  seed: 11,
  ...over,
});

const configOf = (match: SeedMatchPlan): MatchConfig => ({
  bestOf: match.bestOf,
  setPoints: match.setPoints,
  firstServe: match.firstServe,
  lineups: { us: [...match.starters] },
});

describe("buildMatchLog", () => {
  it("replays to the planned sets and finishes the match", () => {
    const { state } = buildMatchLog(plan());

    expect(state.finished).toBe(true);
    expect(state.sets).toEqual([
      { us: 25, them: 20 },
      { us: 20, them: 25 },
      { us: 15, them: 12 },
    ]);
    expect(state.setsWon).toEqual({ us: 2, them: 1 });
  });

  it("opens the log with the match format and the lineup", () => {
    const match = plan({ opponentLineupId: "lineup-2" });
    const [first] = buildMatchLog(match).events;

    expect(first?.event).toEqual({
      type: "match_started",
      bestOf: 3,
      setPoints: 25,
      firstServe: "us",
      lineupId: "lineup-1",
      opponentLineupId: "lineup-2",
    });
  });

  it("gives every event its own id", () => {
    const { events } = buildMatchLog(plan());
    const ids = events.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only lets the player in position 1 serve", () => {
    const match = plan();
    const { events } = buildMatchLog(match);
    const config = configOf(match);

    for (const [index, entry] of events.entries()) {
      const before = matchState(events.slice(0, index), config);

      if (entry.event.type === "stat" && entry.event.action === "serve") {
        expect(entry.event.playerId).toBe(before.court.us[0]);
      }
    }
  });

  it("builds the same log twice from the same plan", () => {
    const first = buildMatchLog(plan()).events.map((entry) => entry.event);
    const second = buildMatchLog(plan()).events.map((entry) => entry.event);

    expect(second).toEqual(first);
  });

  it("records the stats the player profiles and reports need", () => {
    const { state } = buildMatchLog(plan());
    const keys = Object.values(state.totals).flatMap((counts) =>
      Object.keys(counts),
    );

    expect(keys).toContain("attack.kill");
    expect(keys).toContain("serve.ace");
    expect(keys).toContain("reception.rated3");
  });

  it("plays a five-set match", () => {
    const match = plan({
      bestOf: 5,
      sets: [
        [25, 20],
        [20, 25],
        [25, 18],
        [22, 25],
        [15, 11],
      ],
    });
    const { state } = buildMatchLog(match);

    expect(state.finished).toBe(true);
    expect(state.setsWon).toEqual({ us: 3, them: 2 });
  });

  it("takes the deciding set to 15", () => {
    const { state } = buildMatchLog(
      plan({
        sets: [
          [25, 20],
          [20, 25],
          [12, 15],
        ],
      }),
    );

    expect(state.setsWon).toEqual({ us: 1, them: 2 });
    expect(state.sets[2]).toEqual({ us: 12, them: 15 });
  });

  it("refuses a set that cannot end at that score", () => {
    expect(() => buildMatchLog(plan({ sets: [[24, 20]] }))).toThrow(/end/);
    expect(() => buildMatchLog(plan({ sets: [[25, 24]] }))).toThrow(/two/);
  });

  it("refuses a plan that stops before the match is won", () => {
    expect(() =>
      buildMatchLog(
        plan({
          sets: [
            [25, 20],
            [20, 25],
          ],
        }),
      ),
    ).toThrow(/won/);
  });

  it("refuses a plan that keeps playing after the match is won", () => {
    expect(() =>
      buildMatchLog(
        plan({
          sets: [
            [25, 20],
            [25, 18],
            [15, 12],
          ],
        }),
      ),
    ).toThrow(/won/);
  });

  it("refuses a starting six that is not six players", () => {
    expect(() => buildMatchLog(plan({ starters: ["p1"] }))).toThrow(/six/);
  });
});

describe("buildAttendance", () => {
  const players = Array.from({ length: 12 }, (_, index) => ({
    playerId: `p${index}`,
  }));

  it("gives every player a status for every practice", () => {
    const records = buildAttendance(players, 6);

    expect(records).toHaveLength(72);
    expect(new Set(records.map((record) => record.practice))).toEqual(
      new Set([0, 1, 2, 3, 4, 5]),
    );
  });

  it("keeps a weak player under the review threshold", () => {
    const records = buildAttendance([{ playerId: "weak", weak: true }], 6);
    const attended = records.filter(
      (record) => record.status === "present" || record.status === "late",
    ).length;

    expect(attended / records.length).toBeLessThan(0.8);
  });

  it("keeps the rest above the review threshold", () => {
    for (const player of players) {
      const records = buildAttendance([player], 6);
      const attended = records.filter(
        (record) => record.status === "present" || record.status === "late",
      ).length;

      expect(attended / records.length).toBeGreaterThanOrEqual(0.8);
    }
  });

  it("builds the same records twice", () => {
    expect(buildAttendance(players, 6)).toEqual(buildAttendance(players, 6));
  });
});

describe("buildRatingSessions", () => {
  const categories = ["c1", "c2", "c3"];
  const dates = ["2026-09-15", "2026-10-20", "2026-11-25"];

  it("rates every category on every date", () => {
    const sessions = buildRatingSessions([{ playerId: "a" }], categories, dates);

    expect(sessions).toHaveLength(3);
    for (const session of sessions) {
      expect(session.scores.map((score) => score.categoryId)).toEqual(
        categories,
      );
    }
  });

  it("ends a rising player higher than they started", () => {
    const [first, , last] = buildRatingSessions(
      [{ playerId: "a" }],
      categories,
      dates,
    );

    expect(last?.scores[0]?.score).toBeGreaterThan(
      first?.scores[0]?.score ?? 0,
    );
  });

  it("ends a falling player lower than they started", () => {
    const [first, , last] = buildRatingSessions(
      [{ playerId: "a", falling: true }],
      categories,
      dates,
    );

    expect(last?.scores[0]?.score).toBeLessThan(first?.scores[0]?.score ?? 10);
  });

  it("keeps every score on the 1 to 10 scale", () => {
    const players = Array.from({ length: 12 }, (_, index) => ({
      playerId: `p${index}`,
      falling: index % 3 === 0,
    }));

    for (const session of buildRatingSessions(players, categories, dates)) {
      for (const score of session.scores) {
        expect(score.score).toBeGreaterThanOrEqual(1);
        expect(score.score).toBeLessThanOrEqual(10);
      }
    }
  });
});
