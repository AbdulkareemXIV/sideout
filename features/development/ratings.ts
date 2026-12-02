/**
 * Rating trends for a player's development profile.
 *
 * A session holds the coach's scores for the rubric categories on one date. These
 * helpers turn a player's sessions into the latest score per categorygen and the
 * points a chart plots, so the profile and the dashboard read them the same way.
 */

export type RatingSession = {
  id: string;
  /** ISO date the coach rated the player. */
  ratedOn: string;
  /** Category id to score. */
  scores: Record<string, number>;
};

export type TrendPoint = { ratedOn: string; score: number };

const byDate = (a: RatingSession, b: RatingSession) =>
  a.ratedOn.localeCompare(b.ratedOn);

/** The most recent score for every category the player has ever been rated on. */
export function latestByCategory(
  sessions: readonly RatingSession[],
): Record<string, number> {
  const latest: Record<string, number> = {};

  for (const session of [...sessions].sort(byDate)) {
    for (const [categoryId, score] of Object.entries(session.scores)) {
      latest[categoryId] = score;
    }
  }

  return latest;
}

/** One category's scores in date order, ready to plot. */
export function trend(
  sessions: readonly RatingSession[],
  categoryId: string,
): TrendPoint[] {
  return [...sessions]
    .sort(byDate)
    .flatMap((session) =>
      categoryId in session.scores
        ? [{ ratedOn: session.ratedOn, score: session.scores[categoryId]! }]
        : [],
    );
}

/** How far a category moved between the first and the last session. */
export function ratingChange(
  sessions: readonly RatingSession[],
  categoryId: string,
): number | null {
  const points = trend(sessions, categoryId);
  if (points.length < 2) return null;

  return points[points.length - 1]!.score - points[0]!.score;
}

/** The mean score of one session, or null when it scored nothing. */
export function sessionAverage(scores: Record<string, number>): number | null {
  const values = Object.values(scores);
  if (values.length === 0) return null;

  return values.reduce((total, score) => total + score, 0) / values.length;
}
