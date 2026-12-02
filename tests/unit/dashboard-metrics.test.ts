import { describe, expect, it } from "vitest";

import {
  attendanceRate,
  attendanceTrend,
  coachActivity,
  fallingRating,
  LOW_ATTENDANCE_RATE,
  overallRatingChange,
  playersForReview,
  ratingChangeByCategory,
  squadResults,
  type AttendanceRecord,
} from "@/features/dashboard/metrics";
import type { RatingSession } from "@/features/development/ratings";

const record = (
  eventId: string,
  playerId: string,
  status: AttendanceRecord["status"],
  startsAt = "2027-01-10T16:00:00Z",
): AttendanceRecord => ({ eventId, playerId, status, startsAt });

const session = (
  id: string,
  ratedOn: string,
  scores: Record<string, number>,
): RatingSession => ({ id, ratedOn, scores });

describe("attendanceRate", () => {
  it("counts present and late as attended and reports late on its own", () => {
    const summary = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "present"),
      record("p3", "a", "present"),
      record("p4", "a", "late"),
      record("p5", "a", "unexcused"),
    ]);

    expect(summary).toEqual({
      sessions: 5,
      attended: 4,
      late: 1,
      rate: 0.8,
      low: false,
    });
  });

  it("hides the rate until five practices are logged", () => {
    const summary = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "present"),
      record("p3", "a", "present"),
      record("p4", "a", "present"),
    ]);

    expect(summary.rate).toBeNull();
    expect(summary.low).toBe(false);
    expect(summary.sessions).toBe(4);
  });

  it("flags a rate under the threshold once five practices are logged", () => {
    const summary = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "present"),
      record("p3", "a", "present"),
      record("p4", "a", "excused"),
      record("p5", "a", "unexcused"),
    ]);

    expect(summary.rate).toBe(0.6);
    expect(summary.rate! < LOW_ATTENDANCE_RATE).toBe(true);
    expect(summary.low).toBe(true);
  });

  it("counts excused as not attended", () => {
    const summary = attendanceRate([
      record("p1", "a", "excused"),
      record("p2", "a", "excused"),
      record("p3", "a", "excused"),
      record("p4", "a", "excused"),
      record("p5", "a", "present"),
    ]);

    expect(summary.attended).toBe(1);
  });

  it("counts each practice once", () => {
    const summary = attendanceRate([
      record("p1", "a", "present"),
      record("p1", "a", "present"),
      record("p1", "a", "present"),
    ]);

    expect(summary.sessions).toBe(1);
    expect(summary.attended).toBe(1);
  });

  it("has nothing to show when no practice was logged", () => {
    expect(attendanceRate([])).toEqual({
      sessions: 0,
      attended: 0,
      late: 0,
      rate: null,
      low: false,
    });
  });
});

describe("attendanceTrend", () => {
  it("buckets the season month by month in order", () => {
    const trend = attendanceTrend([
      record("p1", "a", "present", "2027-02-10T16:00:00Z"),
      record("p2", "a", "present", "2027-01-10T16:00:00Z"),
    ]);

    expect(trend.map((point) => point.key)).toEqual(["2027-01", "2027-02"]);
  });

  it("rates each bucket on present and late", () => {
    const trend = attendanceTrend([
      record("p1", "a", "present", "2027-01-10T16:00:00Z"),
      record("p2", "a", "late", "2027-01-10T16:00:00Z"),
      record("p3", "a", "unexcused", "2027-01-10T16:00:00Z"),
      record("p4", "a", "unexcused", "2027-01-10T16:00:00Z"),
      record("p5", "a", "present", "2027-02-10T16:00:00Z"),
    ]);

    expect(trend).toEqual([
      { key: "2027-01", rate: 0.5, records: 4, late: 1 },
      { key: "2027-02", rate: 1, records: 1, late: 0 },
    ]);
  });

  it("reads the Riyadh month, not the UTC one", () => {
    const trend = attendanceTrend([
      record("p1", "a", "present", "2027-01-31T22:30:00Z"),
    ]);

    expect(trend[0]!.key).toBe("2027-02");
  });

  it("has nothing to plot without records", () => {
    expect(attendanceTrend([])).toEqual([]);
  });
});

describe("fallingRating", () => {
  it("names a category down a point between the last two sessions", () => {
    const falling = fallingRating([
      session("s1", "2027-01-10", { attack: 8, serve: 7 }),
      session("s2", "2027-02-10", { attack: 6, serve: 7 }),
    ]);

    expect(falling?.categories).toEqual(["attack"]);
    expect(falling?.drop).toBe(2);
  });

  it("does not flag a category that held", () => {
    const falling = fallingRating([
      session("s1", "2027-01-10", { attack: 6 }),
      session("s2", "2027-02-10", { attack: 6 }),
    ]);

    expect(falling?.categories).toEqual([]);
    expect(falling?.averageBelow).toBe(false);
  });

  it("flags a session average below the previous one", () => {
    const falling = fallingRating([
      session("s1", "2027-01-10", { attack: 8, serve: 8 }),
      session("s2", "2027-02-10", { attack: 7, serve: 7 }),
    ]);

    expect(falling?.averageBelow).toBe(true);
    expect(falling?.categories).toEqual(["attack", "serve"]);
  });

  it("compares the last two sessions in date order, not input order", () => {
    const falling = fallingRating([
      session("s2", "2027-02-10", { attack: 5 }),
      session("s1", "2027-01-10", { attack: 9 }),
    ]);

    expect(falling?.categories).toEqual(["attack"]);
  });

  it("has nothing to compare with one session", () => {
    expect(fallingRating([session("s1", "2027-01-10", { attack: 5 })])).toBeNull();
  });

  it("has nothing to compare with no sessions", () => {
    expect(fallingRating([])).toBeNull();
  });
});

describe("squadResults", () => {
  const finished = (squadId: string, sets: { us: number; them: number }[]) => ({
    squadId,
    finished: true,
    sets,
  });

  it("counts won and lost from the set scores", () => {
    const results = squadResults([
      finished("u16", [
        { us: 25, them: 20 },
        { us: 25, them: 18 },
      ]),
      finished("u16", [
        { us: 22, them: 25 },
        { us: 25, them: 20 },
        { us: 12, them: 15 },
      ]),
    ]);

    expect(results.get("u16")).toEqual({
      won: 1,
      lost: 1,
      setsWon: 3,
      setsLost: 2,
      setRatio: 1.5,
    });
  });

  it("ignores a match that has not finished", () => {
    const results = squadResults([
      { squadId: "u16", finished: false, sets: [{ us: 25, them: 20 }] },
    ]);

    expect(results.get("u16")).toBeUndefined();
  });

  it("has no ratio until the squad has lost a set", () => {
    const results = squadResults([
      finished("u16", [
        { us: 25, them: 20 },
        { us: 25, them: 18 },
      ]),
    ]);

    expect(results.get("u16")?.setRatio).toBeNull();
  });

  it("keeps squads apart", () => {
    const results = squadResults([
      finished("u16", [{ us: 25, them: 20 }]),
      finished("u18", [{ us: 20, them: 25 }]),
    ]);

    expect(results.get("u16")?.won).toBe(1);
    expect(results.get("u18")?.lost).toBe(1);
  });

  it("has nothing without a finished match", () => {
    expect(squadResults([]).size).toBe(0);
  });
});

describe("ratingChangeByCategory", () => {
  it("averages a category across the squad's players", () => {
    const rows = ratingChangeByCategory([
      {
        squadId: "u16",
        players: [
          {
            playerId: "a",
            sessions: [
              session("a1", "2027-01-10", { attack: 6 }),
              session("a2", "2027-02-10", { attack: 8 }),
            ],
          },
          {
            playerId: "b",
            sessions: [
              session("b1", "2027-01-10", { attack: 8 }),
              session("b2", "2027-02-10", { attack: 9 }),
            ],
          },
        ],
      },
    ]);

    expect(rows).toEqual([
      { squadId: "u16", categoryId: "attack", average: 1.5, players: 2 },
    ]);
  });

  it("leaves out a player with a single session in that category", () => {
    const rows = ratingChangeByCategory([
      {
        squadId: "u16",
        players: [
          {
            playerId: "a",
            sessions: [session("a1", "2027-01-10", { attack: 6 })],
          },
        ],
      },
    ]);

    expect(rows).toEqual([]);
  });

  it("keeps squads apart", () => {
    const rows = ratingChangeByCategory([
      {
        squadId: "u16",
        players: [
          {
            playerId: "a",
            sessions: [
              session("a1", "2027-01-10", { attack: 6 }),
              session("a2", "2027-02-10", { attack: 7 }),
            ],
          },
        ],
      },
      {
        squadId: "u18",
        players: [
          {
            playerId: "b",
            sessions: [
              session("b1", "2027-01-10", { attack: 8 }),
              session("b2", "2027-02-10", { attack: 7 }),
            ],
          },
        ],
      },
    ]);

    expect(rows).toEqual([
      { squadId: "u16", categoryId: "attack", average: 1, players: 1 },
      { squadId: "u18", categoryId: "attack", average: -1, players: 1 },
    ]);
  });
});

describe("overallRatingChange", () => {
  it("averages the category averages", () => {
    expect(
      overallRatingChange([
        { squadId: "u16", categoryId: "attack", average: 1, players: 2 },
        { squadId: "u16", categoryId: "serve", average: -0.5, players: 3 },
      ]),
    ).toBe(0.25);
  });

  it("has nothing without a category change", () => {
    expect(overallRatingChange([])).toBeNull();
  });
});

describe("playersForReview", () => {
  const flagged = (sessions: RatingSession[]) => fallingRating(sessions);

  it("flags a player under the attendance threshold", () => {
    const attendance = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "unexcused"),
      record("p3", "a", "unexcused"),
      record("p4", "a", "unexcused"),
      record("p5", "a", "unexcused"),
    ]);

    const review = playersForReview([
      { playerId: "a", attendance, falling: null },
    ]);

    expect(review).toHaveLength(1);
    expect(review[0]).toMatchObject({
      playerId: "a",
      reasons: ["attendance"],
      drop: 0,
    });
    expect(review[0]!.shortfall).toBeCloseTo(0.6);
  });

  it("flags a player whose ratings fell", () => {
    const attendance = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "present"),
      record("p3", "a", "present"),
      record("p4", "a", "present"),
      record("p5", "a", "present"),
    ]);

    const review = playersForReview([
      {
        playerId: "a",
        attendance,
        falling: flagged([
          session("s1", "2027-01-10", { attack: 8 }),
          session("s2", "2027-02-10", { attack: 6 }),
        ]),
      },
    ]);

    expect(review).toEqual([
      { playerId: "a", reasons: ["ratings"], shortfall: 0, drop: 2 },
    ]);
  });

  it("gives both reasons when both are true", () => {
    const attendance = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "unexcused"),
      record("p3", "a", "unexcused"),
      record("p4", "a", "unexcused"),
      record("p5", "a", "unexcused"),
    ]);

    const review = playersForReview([
      {
        playerId: "a",
        attendance,
        falling: flagged([
          session("s1", "2027-01-10", { attack: 8 }),
          session("s2", "2027-02-10", { attack: 7 }),
        ]),
      },
    ]);

    expect(review[0]?.reasons).toEqual(["attendance", "ratings"]);
  });

  it("leaves out a player with nothing to flag", () => {
    const attendance = attendanceRate([
      record("p1", "a", "present"),
      record("p2", "a", "present"),
      record("p3", "a", "present"),
      record("p4", "a", "present"),
      record("p5", "a", "late"),
    ]);

    const review = playersForReview([
      {
        playerId: "a",
        attendance,
        falling: flagged([
          session("s1", "2027-01-10", { attack: 7 }),
          session("s2", "2027-02-10", { attack: 7 }),
        ]),
      },
    ]);

    expect(review).toEqual([]);
  });

  it("sorts by attendance shortfall, then by rating drop", () => {
    const low = (shortfall: number, playerId: string) => {
      const attended = Math.round((LOW_ATTENDANCE_RATE - shortfall) * 5);

      return {
        playerId,
        attendance: attendanceRate(
          Array.from({ length: 5 }, (_, index) =>
            record(`p${index}`, playerId, index < attended ? "present" : "unexcused"),
          ),
        ),
        falling: null,
      };
    };

    const review = playersForReview([
      low(0.2, "a"),
      {
        playerId: "b",
        attendance: attendanceRate([
          record("p1", "b", "present"),
          record("p2", "b", "present"),
          record("p3", "b", "present"),
          record("p4", "b", "present"),
          record("p5", "b", "present"),
        ]),
        falling: flagged([
          session("s1", "2027-01-10", { attack: 8 }),
          session("s2", "2027-02-10", { attack: 6 }),
        ]),
      },
      low(0.4, "c"),
    ]);

    expect(review.map((flag) => flag.playerId)).toEqual(["c", "a", "b"]);
  });
});

describe("coachActivity", () => {
  it("reports the last practice, the last rating and the match count", () => {
    const [activity] = coachActivity([
      {
        coachId: "c1",
        name: "Omar",
        squads: ["U16"],
        practices: ["2027-01-10T16:00:00Z", "2027-02-10T16:00:00Z"],
        ratings: ["2027-01-20", "2027-01-05"],
        matches: ["2027-01-12T16:00:00Z", "2027-01-19T16:00:00Z"],
      },
    ]);

    expect(activity).toEqual({
      coachId: "c1",
      name: "Omar",
      squads: ["U16"],
      lastPractice: "2027-02-10T16:00:00Z",
      lastRating: "2027-01-20",
      matches: 2,
    });
  });

  it("leaves a date null when the coach has none", () => {
    const [activity] = coachActivity([
      {
        coachId: "c1",
        name: "Omar",
        squads: [],
        practices: [],
        ratings: [],
        matches: [],
      },
    ]);

    expect(activity?.lastPractice).toBeNull();
    expect(activity?.lastRating).toBeNull();
    expect(activity?.matches).toBe(0);
  });

  it("keeps the coaches in the order given", () => {
    const rows = coachActivity([
      {
        coachId: "c1",
        name: "Omar",
        squads: [],
        practices: [],
        ratings: [],
        matches: [],
      },
      {
        coachId: "c2",
        name: "Layla",
        squads: [],
        practices: [],
        ratings: [],
        matches: [],
      },
    ]);

    expect(rows.map((row) => row.coachId)).toEqual(["c1", "c2"]);
  });
});
