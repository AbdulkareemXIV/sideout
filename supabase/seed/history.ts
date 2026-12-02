// Builds the demo history the seed writes: finished match logs, attendance and
// rating sessions. The match log is generated against the real rules engine, so a
// seeded match replays exactly like one played in match mode.

import {
  matchState,
  targetPoints,
  type MatchConfig,
  type MatchEvent,
  type MatchEventInput,
  type MatchState,
  type StatAction,
  type StatResult,
  type Team,
} from "../../features/match/engine.ts";

export type SeedMatchPlan = {
  /** The saved lineup the match was started from. */
  lineupId: string;
  /** Set for a scrimmage against another lineup in the academy. */
  opponentLineupId?: string;
  bestOf: 3 | 5;
  setPoints: number;
  firstServe: Team;
  /** [us, them] per set, in order. Every set has to end on its target. */
  sets: readonly (readonly [number, number])[];
  /** Our starting six, in position order. */
  starters: readonly string[];
  /** Keeps the same plan producing the same log. */
  seed?: number;
};

export type SeedMatchLog = {
  events: MatchEvent[];
  state: MatchState;
};

/** Non-scoring stats, so the profiles and the report have something to show. */
const FILLERS: readonly { action: StatAction; result: StatResult }[] = [
  { action: "reception", result: "rated3" },
  { action: "reception", result: "rated2" },
  { action: "dig", result: "in" },
  { action: "set", result: "assist" },
  { action: "attack", result: "inPlay" },
];

function seeded(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function check(plan: SeedMatchPlan): void {
  if (plan.starters.length !== 6) {
    throw new Error("A starting six needs exactly six players.");
  }

  const config: MatchConfig = {
    bestOf: plan.bestOf,
    setPoints: plan.setPoints,
    firstServe: plan.firstServe,
  };
  const needed = Math.floor(plan.bestOf / 2) + 1;
  const won: Record<Team, number> = { us: 0, them: 0 };

  for (const [index, [us, them]] of plan.sets.entries()) {
    if (won.us >= needed || won.them >= needed) {
      throw new Error("The plan keeps playing after the match was won.");
    }

    const target = targetPoints(index, config);

    if (Math.max(us, them) !== target) {
      throw new Error(`Set ${index + 1} has to end at ${target} points.`);
    }

    if (Math.abs(us - them) < 2) {
      throw new Error(`Set ${index + 1} has to be won by two.`);
    }

    won[us > them ? "us" : "them"] += 1;
  }

  if (won.us < needed && won.them < needed) {
    throw new Error("The plan stops before the match is won.");
  }
}

/**
 * The rally that scores the planned point for the planned side. Every branch ends
 * with the point going the planned way, so the set scores stay as planned.
 */
function rallyEvent(
  winner: Team,
  state: MatchState,
  rally: number,
  random: () => number,
): MatchEventInput {
  const court = state.court.us;
  const frontRow = [court[1], court[2], court[3]].filter(
    (player): player is string => Boolean(player),
  );
  const hitter = frontRow[rally % frontRow.length] ?? court[0]!;

  if (winner === "us") {
    // Serving, only an ace can end the rally for us; receiving, a kill or a block.
    if (state.serving === "us") {
      return {
        type: "stat",
        team: "us",
        playerId: court[0]!,
        action: "serve",
        result: "ace",
      };
    }

    return random() < 0.18
      ? {
          type: "stat",
          team: "us",
          playerId: hitter,
          action: "block",
          result: "solo",
        }
      : {
          type: "stat",
          team: "us",
          playerId: hitter,
          action: "attack",
          result: "kill",
        };
  }

  // They take the rally: our serve or attack error, a blocked attack, or a clean
  // point. Each of them hands them the point, so the planned score still holds.
  const roll = random();

  if (state.serving === "us") {
    return roll < 0.15
      ? {
          type: "stat",
          team: "us",
          playerId: court[0]!,
          action: "serve",
          result: "error",
        }
      : roll < 0.42
        ? {
            type: "stat",
            team: "us",
            playerId: hitter,
            action: "attack",
            result: "error",
          }
        : { type: "opponent_point" };
  }

  if (roll < 0.28) {
    return {
      type: "stat",
      team: "us",
      playerId: hitter,
      action: "attack",
      result: "error",
    };
  }

  return roll < 0.38
    ? {
        type: "stat",
        team: "us",
        playerId: hitter,
        action: "attack",
        result: "blocked",
      }
    : { type: "opponent_point" };
}

function filler(state: MatchState, random: () => number): MatchEventInput {
  const court = state.court.us;
  const pick = FILLERS[Math.floor(random() * FILLERS.length)] ?? FILLERS[0]!;
  const player = court[Math.floor(random() * court.length)] ?? court[0]!;

  return {
    type: "stat",
    team: "us",
    playerId: player,
    action: pick.action,
    result: pick.result,
  };
}

/**
 * Builds a finished match's event log from the planned set scores. Every event is
 * legal, so replaying the log gives back the planned scores and the per-player
 * totals the match report writes.
 */
export function buildMatchLog(plan: SeedMatchPlan): SeedMatchLog {
  check(plan);

  const config: MatchConfig = {
    bestOf: plan.bestOf,
    setPoints: plan.setPoints,
    firstServe: plan.firstServe,
    lineups: { us: [...plan.starters] },
  };

  const events: MatchEvent[] = [];
  const append = (event: MatchEventInput) => {
    events.push({ id: crypto.randomUUID(), event });
  };

  append({
    type: "match_started",
    bestOf: plan.bestOf,
    setPoints: plan.setPoints,
    firstServe: plan.firstServe,
    lineupId: plan.lineupId,
    ...(plan.opponentLineupId
      ? { opponentLineupId: plan.opponentLineupId }
      : {}),
  });

  const random = seeded(plan.seed ?? 1);
  let state = matchState(events, config);
  let rally = 0;

  for (const [setIndex, [usScore, themScore]] of plan.sets.entries()) {
    let timeout = false;

    // The set is over once the log moves past it: the engine resets the score.
    while (
      state.sets.length === setIndex &&
      (state.score.us !== usScore || state.score.them !== themScore)
    ) {
      const remaining = {
        us: usScore - state.score.us,
        them: themScore - state.score.them,
      };

      if (!timeout && remaining.us + remaining.them <= 5) {
        append({ type: "timeout", team: "them" });
        state = matchState(events, config);
        timeout = true;
      }

      if (rally % 2 === 0) {
        append(filler(state, random));
        state = matchState(events, config);
      }

      // The set ends on the winner's target point, so the losing side has to
      // reach its score first: pick whichever side is furthest from its share.
      const share = (left: number, planned: number) =>
        planned === 0 ? 0 : left / planned;
      const usShare = share(remaining.us, usScore);
      const themShare = share(remaining.them, themScore);
      const winner: Team =
        usShare > themShare
          ? "us"
          : themShare > usShare
            ? "them"
            : rally % 2 === 0
              ? "us"
              : "them";

      append(rallyEvent(winner, state, rally, random));
      state = matchState(events, config);
      rally += 1;
    }
  }

  return { events, state };
}

export type AttendanceStatus = "present" | "late" | "excused" | "unexcused";

export type SeedAttendancePlayer = {
  playerId: string;
  /** A player the demo flags for review: they miss two practices in three. */
  weak?: boolean;
};

export type SeedAttendanceRecord = {
  playerId: string;
  /** Zero-based practice number, in date order. */
  practice: number;
  status: AttendanceStatus;
};

function attendanceStatus(
  index: number,
  practice: number,
  weak: boolean,
): AttendanceStatus {
  if (weak) return practice % 3 === 0 ? "present" : "unexcused";
  if ((index + practice) % 11 === 0) return "excused";
  if ((index * 2 + practice) % 6 === 0) return "late";

  return "present";
}

/**
 * One status per player per practice. Most players attend nearly everything, so the
 * squad rate reads well; a weak player stays under the review threshold.
 */
export function buildAttendance(
  players: readonly SeedAttendancePlayer[],
  practices: number,
): SeedAttendanceRecord[] {
  const records: SeedAttendanceRecord[] = [];

  for (const [index, player] of players.entries()) {
    for (let practice = 0; practice < practices; practice += 1) {
      records.push({
        playerId: player.playerId,
        practice,
        status: attendanceStatus(index, practice, Boolean(player.weak)),
      });
    }
  }

  return records;
}

export type SeedRatingPlayer = {
  playerId: string;
  /** A player whose ratings fall between the first and the last session. */
  falling?: boolean;
};

export type SeedRatingSession = {
  playerId: string;
  ratedOn: string;
  scores: { categoryId: string; score: number }[];
};

const clampScore = (score: number) => Math.min(10, Math.max(1, score));

/**
 * A rating session per player per date, scoring every rubric category. Scores
 * climb session by session, or fall for a player the demo flags for review.
 */
export function buildRatingSessions(
  players: readonly SeedRatingPlayer[],
  categories: readonly string[],
  dates: readonly string[],
  start = 4,
): SeedRatingSession[] {
  return players.flatMap((player, playerIndex) =>
    dates.map((ratedOn, sessionIndex) => ({
      playerId: player.playerId,
      ratedOn,
      scores: categories.map((categoryId, categoryIndex) => ({
        categoryId,
        score: clampScore(
          start +
            (playerIndex % 3) +
            (categoryIndex % 2) +
            (player.falling ? -sessionIndex : sessionIndex),
        ),
      })),
    })),
  );
}
