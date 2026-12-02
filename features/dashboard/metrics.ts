/**
 * Academy-wide metrics for the director dashboard.
 *
 * Attendance, match results and rating change are read through the same helpers
 * the player profile uses, so a squad card and a player profile never disagree.
 */

import { ratingChange, sessionAverage, type RatingSession } from "@/features/development/ratings";
import type { SetScore } from "@/features/match/engine";
import { dayKey } from "@/features/schedule/calendar";

/** Below this many logged practices a rate is too noisy to flag anyone. */
export const MIN_ATTENDANCE_SESSIONS = 5;

/** Under this share of logged practices a player is flagged for review. */
export const LOW_ATTENDANCE_RATE = 0.8;

/** A category down this many points between the last two sessions has fallen. */
export const FALLING_DROP = 1;

export type AttendanceStatus = "present" | "late" | "excused" | "unexcused";

export type AttendanceRecord = {
  eventId: string;
  playerId: string;
  status: AttendanceStatus;
  /** When the practice started, for the season trend. */
  startsAt: string;
};

export type AttendanceSummary = {
  /** Practices with a record: one per player per practice. */
  sessions: number;
  /** Present or late. Late is also reported on its own. */
  attended: number;
  late: number;
  /** Null below MIN_ATTENDANCE_SESSIONS. */
  rate: number | null;
  /** True when the rate is known and under LOW_ATTENDANCE_RATE. */
  low: boolean;
};

const attended = (status: AttendanceStatus) =>
  status === "present" || status === "late";

/** Attendance rate: (present + late) ÷ scheduled practices with a record. */
export function attendanceRate(
  records: readonly AttendanceRecord[],
): AttendanceSummary {
  const byPractice = new Map<string, AttendanceStatus>();

  for (const record of records) {
    byPractice.set(`${record.eventId}:${record.playerId}`, record.status);
  }

  const statuses = [...byPractice.values()];
  const sessions = statuses.length;
  const attendedCount = statuses.filter(attended).length;
  const rate =
    sessions >= MIN_ATTENDANCE_SESSIONS ? attendedCount / sessions : null;

  return {
    sessions,
    attended: attendedCount,
    late: statuses.filter((status) => status === "late").length,
    rate,
    low: rate !== null && rate < LOW_ATTENDANCE_RATE,
  };
}

export type AttendancePoint = {
  /** Riyadh month, "YYYY-MM". */
  key: string;
  rate: number;
  records: number;
  late: number;
};

/** The attendance rate month by month through the season. */
export function attendanceTrend(
  records: readonly AttendanceRecord[],
): AttendancePoint[] {
  const buckets = new Map<string, AttendanceStatus[]>();

  for (const record of records) {
    const key = dayKey(record.startsAt).slice(0, 7);
    const bucket = buckets.get(key);

    if (bucket) {
      bucket.push(record.status);
    } else {
      buckets.set(key, [record.status]);
    }
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, statuses]) => ({
      key,
      rate: statuses.filter(attended).length / statuses.length,
      records: statuses.length,
      late: statuses.filter((status) => status === "late").length,
    }));
}

export type FallingRating = {
  /** Categories down FALLING_DROP or more between the last two sessions. */
  categories: string[];
  /** The last session's average is below the previous session's average. */
  averageBelow: boolean;
  /** How far the furthest category fell; 0 when none did. */
  drop: number;
};

/**
 * A player's ratings are falling when a category dropped a point or more
 * between the last two sessions, or the session average went down.
 */
export function fallingRating(
  sessions: readonly RatingSession[],
): FallingRating | null {
  if (sessions.length < 2) return null;

  const ordered = [...sessions].sort((a, b) =>
    a.ratedOn.localeCompare(b.ratedOn),
  );
  const previous = ordered[ordered.length - 2]!;
  const latest = ordered[ordered.length - 1]!;

  const categories = Object.entries(latest.scores).flatMap(
    ([categoryId, score]) => {
      const before = previous.scores[categoryId];

      return before !== undefined && before - score >= FALLING_DROP
        ? [categoryId]
        : [];
    },
  );

  const latestAverage = sessionAverage(latest.scores);
  const previousAverage = sessionAverage(previous.scores);

  return {
    categories,
    averageBelow:
      latestAverage !== null &&
      previousAverage !== null &&
      latestAverage < previousAverage,
    drop: categories.reduce(
      (furthest, categoryId) =>
        Math.max(
          furthest,
          (previous.scores[categoryId] ?? 0) - (latest.scores[categoryId] ?? 0),
        ),
      0,
    ),
  };
}

export type MatchOutcome = {
  squadId: string;
  finished: boolean;
  sets: readonly SetScore[];
};

export type SquadResults = {
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  /** Sets won ÷ sets lost; null until the squad has lost a set. */
  setRatio: number | null;
};

/** Won, lost and set ratio per squad, over finished matches only. */
export function squadResults(
  outcomes: readonly MatchOutcome[],
): Map<string, SquadResults> {
  const results = new Map<string, SquadResults>();

  for (const outcome of outcomes) {
    if (!outcome.finished) continue;

    const current = results.get(outcome.squadId) ?? {
      won: 0,
      lost: 0,
      setsWon: 0,
      setsLost: 0,
      setRatio: null,
    };

    const setsWon = outcome.sets.filter((set) => set.us > set.them).length;
    const setsLost = outcome.sets.length - setsWon;
    const won = current.won + (setsWon > setsLost ? 1 : 0);
    const lost = current.lost + (setsWon < setsLost ? 1 : 0);
    const totalWon = current.setsWon + setsWon;
    const totalLost = current.setsLost + setsLost;

    results.set(outcome.squadId, {
      won,
      lost,
      setsWon: totalWon,
      setsLost: totalLost,
      setRatio: totalLost === 0 ? null : totalWon / totalLost,
    });
  }

  return results;
}

export type SquadRatings = {
  squadId: string;
  players: readonly { playerId: string; sessions: readonly RatingSession[] }[];
};

export type CategoryChange = {
  squadId: string;
  categoryId: string;
  /** Mean change across the players with two or more sessions in the category. */
  average: number;
  /** How many players the average covers. */
  players: number;
};

/** Average rating change per squad and per skill category. */
export function ratingChangeByCategory(
  squads: readonly SquadRatings[],
): CategoryChange[] {
  const rows: CategoryChange[] = [];

  for (const squad of squads) {
    const changes = new Map<string, number[]>();

    for (const player of squad.players) {
      for (const categoryId of Object.keys(
        Object.assign({}, ...player.sessions.map((entry) => entry.scores)),
      )) {
        const change = ratingChange(player.sessions, categoryId);
        if (change === null) continue;

        const list = changes.get(categoryId);

        if (list) {
          list.push(change);
        } else {
          changes.set(categoryId, [change]);
        }
      }
    }

    for (const [categoryId, values] of changes) {
      rows.push({
        squadId: squad.squadId,
        categoryId,
        average:
          values.reduce((total, value) => total + value, 0) / values.length,
        players: values.length,
      });
    }
  }

  return rows.sort(
    (a, b) =>
      a.squadId.localeCompare(b.squadId) ||
      a.categoryId.localeCompare(b.categoryId),
  );
}

/** A squad's overall change: the mean of its category averages. */
export function overallRatingChange(
  rows: readonly CategoryChange[],
): number | null {
  if (rows.length === 0) return null;

  return rows.reduce((total, row) => total + row.average, 0) / rows.length;
}

export type ReviewCandidate = {
  playerId: string;
  attendance: AttendanceSummary;
  falling: FallingRating | null;
};

export type ReviewFlag = {
  playerId: string;
  reasons: ("attendance" | "ratings")[];
  /** Share of practices missed below the threshold; 0 when attendance is fine. */
  shortfall: number;
  /** Rating points the worst category fell; 0 when ratings are fine. */
  drop: number;
};

/**
 * Players worth a look: low attendance or falling ratings, the biggest
 * attendance shortfall first, then the furthest rating drop.
 */
export function playersForReview(
  players: readonly ReviewCandidate[],
): ReviewFlag[] {
  const flags: ReviewFlag[] = [];

  for (const player of players) {
    const attendance = player.attendance.low;
    const ratings =
      player.falling !== null &&
      (player.falling.categories.length > 0 || player.falling.averageBelow);

    if (!attendance && !ratings) continue;

    flags.push({
      playerId: player.playerId,
      reasons: [
        ...(attendance ? (["attendance"] as const) : []),
        ...(ratings ? (["ratings"] as const) : []),
      ],
      shortfall:
        attendance && player.attendance.rate !== null
          ? LOW_ATTENDANCE_RATE - player.attendance.rate
          : 0,
      drop: ratings ? player.falling?.drop ?? 0 : 0,
    });
  }

  return flags.sort(
    (a, b) =>
      b.shortfall - a.shortfall ||
      b.drop - a.drop ||
      a.playerId.localeCompare(b.playerId),
  );
}

export type CoachActivityInput = {
  coachId: string;
  name: string;
  squads: string[];
  /** When each practice the coach logged started. */
  practices: readonly string[];
  /** The date of each rating session the coach recorded. */
  ratings: readonly string[];
  /** When each match the coach recorded started. */
  matches: readonly string[];
};

export type CoachActivity = {
  coachId: string;
  name: string;
  squads: string[];
  lastPractice: string | null;
  lastRating: string | null;
  matches: number;
};

const latest = (dates: readonly string[]): string | null =>
  dates.length === 0 ? null : dates.reduce((a, b) => (a > b ? a : b));

/** What each coach last did, so the director can see who has gone quiet. */
export function coachActivity(
  coaches: readonly CoachActivityInput[],
): CoachActivity[] {
  return coaches.map((coach) => ({
    coachId: coach.coachId,
    name: coach.name,
    squads: [...coach.squads],
    lastPractice: latest(coach.practices),
    lastRating: latest(coach.ratings),
    matches: coach.matches.length,
  }));
}
