import { describe, expect, it } from "vitest";

import {
  latestByCategory,
  ratingChange,
  sessionAverage,
  trend,
  type RatingSession,
} from "@/features/development/ratings";

const sessions: RatingSession[] = [
  {
    id: "s1",
    ratedOn: "2026-09-01",
    scores: { serving: 4, passing: 5, attacking: 3 },
  },
  {
    id: "s2",
    ratedOn: "2026-10-15",
    scores: { serving: 6, passing: 6, attacking: 5 },
  },
  {
    id: "s3",
    ratedOn: "2026-11-20",
    scores: { serving: 7, attacking: 6 },
  },
];

describe("rating sessions", () => {
  it("keeps the newest score for each category", () => {
    expect(latestByCategory(sessions)).toEqual({
      serving: 7,
      passing: 6,
      attacking: 6,
    });
  });

  it("has no scores before the first session", () => {
    expect(latestByCategory([])).toEqual({});
  });

  it("reads sessions in date order even when they arrive unsorted", () => {
    expect(trend([sessions[2]!, sessions[0]!, sessions[1]!], "serving")).toEqual([
      { ratedOn: "2026-09-01", score: 4 },
      { ratedOn: "2026-10-15", score: 6 },
      { ratedOn: "2026-11-20", score: 7 },
    ]);
  });

  it("leaves out sessions that did not score the category", () => {
    expect(trend(sessions, "passing")).toHaveLength(2);
  });

  it("measures the change between the first and the last score", () => {
    expect(ratingChange(sessions, "serving")).toBe(3);
    expect(ratingChange(sessions, "attacking")).toBe(3);
  });

  it("has no change from a single score", () => {
    expect(ratingChange(sessions, "blocking")).toBeNull();
    expect(
      ratingChange([{ id: "s1", ratedOn: "2026-09-01", scores: { serving: 4 } }], "serving"),
    ).toBeNull();
  });

  it("averages the scores of one session", () => {
    expect(sessionAverage(sessions[0]!.scores)).toBe(4);
  });

  it("has no average for a session without scores", () => {
    expect(sessionAverage({})).toBeNull();
  });
});
