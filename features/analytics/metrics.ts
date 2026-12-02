/**
 * Match metrics derived from a player's stat counts.
 *
 * The counts come from `match_player_totals`, whose keys are the stat keys the
 * match engine records ("attack.kill", "reception.rated3", ...). Every formula
 * lives here so profiles, match reports and the dashboard always agree.
 */

/** Below this many attempts a percentage is too noisy to show. */
export const MIN_ATTEMPTS = 10;

export type StatCounts = Record<string, number>;

export type PlayerMetrics = {
  kills: number;
  attackErrors: number;
  attackAttempts: number;
  receptionAttempts: number;
  serveAttempts: number;
  hittingEfficiency: number | null;
  receptionAverage: number | null;
  points: number;
  killPercentage: number | null;
  acePercentage: number | null;
  serveErrorPercentage: number | null;
  perfectPassPercentage: number | null;
};

const count = (counts: StatCounts, key: string): number => counts[key] ?? 0;

const ratio = (part: number, whole: number): number | null =>
  whole >= MIN_ATTEMPTS ? part / whole : null;

export function playerMetrics(counts: StatCounts): PlayerMetrics {
  const kills = count(counts, "attack.kill");
  const attackErrors =
    count(counts, "attack.error") + count(counts, "attack.blocked");
  const attackAttempts = kills + attackErrors + count(counts, "attack.inPlay");

  const aces = count(counts, "serve.ace");
  const serveAttempts =
    aces + count(counts, "serve.in") + count(counts, "serve.error");

  const rated3 = count(counts, "reception.rated3");
  const rated2 = count(counts, "reception.rated2");
  const rated1 = count(counts, "reception.rated1");
  const rated0 = count(counts, "reception.rated0");
  const receptionAttempts = rated3 + rated2 + rated1 + rated0;
  const receptionTotal = rated3 * 3 + rated2 * 2 + rated1;

  return {
    kills,
    attackErrors,
    attackAttempts,
    receptionAttempts,
    serveAttempts,
    hittingEfficiency:
      attackAttempts >= MIN_ATTEMPTS
        ? (kills - attackErrors) / attackAttempts
        : null,
    receptionAverage:
      receptionAttempts >= MIN_ATTEMPTS
        ? receptionTotal / receptionAttempts
        : null,
    points:
      kills +
      aces +
      count(counts, "block.solo") +
      0.5 * count(counts, "block.assist"),
    killPercentage: ratio(kills, attackAttempts),
    acePercentage: ratio(aces, serveAttempts),
    serveErrorPercentage: ratio(count(counts, "serve.error"), serveAttempts),
    perfectPassPercentage: ratio(rated3, receptionAttempts),
  };
}

/** A total divided by the sets played, or null when no set was played. */
export function perSet(total: number, setsPlayed: number): number | null {
  return setsPlayed > 0 ? total / setsPlayed : null;
}
