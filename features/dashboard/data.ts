import type { SupabaseClient } from "@supabase/supabase-js";

import type { RatingSession } from "@/features/development/ratings";
import {
  matchState,
  type MatchConfig,
  type MatchEvent,
  type MatchEventInput,
} from "@/features/match/engine";
import type { Database } from "@/lib/database.types";

import {
  attendanceRate,
  attendanceTrend,
  coachActivity,
  fallingRating,
  overallRatingChange,
  playersForReview,
  ratingChangeByCategory,
  squadResults,
  type AttendancePoint,
  type AttendanceRecord,
  type AttendanceStatus,
  type AttendanceSummary,
  type CategoryChange,
  type CoachActivity,
  type ReviewFlag,
  type SquadResults,
} from "./metrics";

type Client = SupabaseClient<Database>;

export type SquadCard = {
  id: string;
  name: string;
  ageGroup: string;
  players: number;
  attendance: AttendanceSummary;
  trend: AttendancePoint[];
  results: SquadResults;
  ratingChange: number | null;
};

export type DashboardReview = ReviewFlag & {
  name: string;
  attendance: AttendanceSummary;
};

export type DashboardData = {
  squads: SquadCard[];
  totals: {
    squads: number;
    players: number;
    practices: number;
    matches: number;
    attendance: AttendanceSummary;
    /** The academy's attendance month by month. */
    trend: AttendancePoint[];
  };
  categories: { id: string; name: string }[];
  categoryChanges: CategoryChange[];
  review: DashboardReview[];
  coaches: CoachActivity[];
};

const push = <T,>(map: Map<string, T[]>, key: string, value: T) => {
  const list = map.get(key);

  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
};
/** PostgREST caps a response at 1000 rows, so a long log is read in pages. */
const EVENT_PAGE = 1000;

async function loadMatchEvents(supabase: Client, matchIds: string[]) {
  const rows: { id: string; match_id: string; payload: unknown }[] = [];

  for (let from = 0; ; from += EVENT_PAGE) {
    const { data } = await supabase
      .from("match_events")
      .select("id, match_id, payload")
      .in("match_id", matchIds)
      .order("match_id")
      .order("seq")
      .range(from, from + EVENT_PAGE - 1);

    if (!data || data.length === 0) break;

    rows.push(...data);

    if (data.length < EVENT_PAGE) break;
  }

  return rows;
}


/**
 * Everything the director dashboard shows, in one round of queries: one per
 * table, then the metrics from `./metrics` folded over them.
 */
export async function loadDashboard(supabase: Client): Promise<DashboardData> {
  const [
    { data: squadRows },
    { data: membershipRows },
    { data: playerRows },
    { data: practiceRows },
    { data: attendanceRows },
    { data: matchRows },
    { data: sessionRows },
    { data: categoryRows },
    { data: coachRows },
    { data: assignmentRows },
  ] = await Promise.all([
    supabase.from("squads").select("id, name, age_group").order("age_group"),
    supabase
      .from("squad_memberships")
      .select("squad_id, player_id")
      .is("end_date", null),
    supabase.from("players").select("id, full_name"),
    supabase
      .from("events")
      .select("id, squad_id, starts_at, created_by")
      .eq("type", "practice"),
    supabase.from("attendance").select("event_id, player_id, status"),
    supabase
      .from("matches")
      .select(
        "id, squad_id, status, best_of, set_points, first_serve, created_at, created_by",
      ),
    supabase
      .from("rating_sessions")
      .select("id, player_id, coach_id, rated_on, ratings (category_id, score)"),
    supabase
      .from("rubric_categories")
      .select("id, name, sort_order")
      .order("sort_order")
      .order("name"),
    supabase.from("profiles").select("id, full_name").eq("role", "coach"),
    supabase.from("coach_assignments").select("coach_id, squads (name)"),
  ]);

  const practiceById = new Map(
    (practiceRows ?? []).map((practice) => [
      practice.id,
      { squadId: practice.squad_id, startsAt: practice.starts_at },
    ]),
  );

  const attendance: AttendanceRecord[] = (attendanceRows ?? []).flatMap((row) => {
    const practice = practiceById.get(row.event_id);
    if (!practice) return [];

    return [
      {
        eventId: row.event_id,
        playerId: row.player_id,
        status: row.status as AttendanceStatus,
        startsAt: practice.startsAt,
      },
    ];
  });

  const nameOf = new Map(
    (playerRows ?? []).map((player) => [player.id, player.full_name]),
  );

  const playersBySquad = new Map<string, string[]>();
  for (const membership of membershipRows ?? []) {
    push(playersBySquad, membership.squad_id, membership.player_id);
  }

  const attendanceByPlayer = new Map<string, AttendanceRecord[]>();
  for (const record of attendance) {
    push(attendanceByPlayer, record.playerId, record);
  }

  const sessionsByPlayer = new Map<string, RatingSession[]>();
  for (const row of sessionRows ?? []) {
    push(sessionsByPlayer, row.player_id, {
      id: row.id,
      ratedOn: row.rated_on,
      scores: Object.fromEntries(
        (row.ratings ?? []).map((rating) => [rating.category_id, rating.score]),
      ),
    });
  }

  const finished = (matchRows ?? []).filter(
    (match) => match.status === "finished",
  );
  const finishedIds = finished.map((match) => match.id);

  const eventRows =
    finishedIds.length > 0
      ? await loadMatchEvents(supabase, finishedIds)
      : [];

  const eventsByMatch = new Map<string, MatchEvent[]>();
  for (const row of eventRows ?? []) {
    push(eventsByMatch, row.match_id, {
      id: row.id,
      event: row.payload as MatchEventInput,
    });
  }

  const outcomes = finished.map((match) => {
    const config: MatchConfig = {
      bestOf: match.best_of as 3 | 5,
      setPoints: match.set_points,
      firstServe: match.first_serve as "us" | "them",
    };
    const state = matchState(eventsByMatch.get(match.id) ?? [], config);

    return {
      squadId: match.squad_id,
      finished: state.finished,
      sets: state.sets,
    };
  });

  const results = squadResults(outcomes);

  const changesBySquad = new Map(
    (squadRows ?? []).map((squad) => [
      squad.id,
      categoryChangesFor(
        squad.id,
        playersBySquad.get(squad.id) ?? [],
        sessionsByPlayer,
      ),
    ]),
  );

  const squads = (squadRows ?? []).map((squad) => {
    const playerIds = playersBySquad.get(squad.id) ?? [];
    const records = attendance.filter(
      (record) => practiceById.get(record.eventId)?.squadId === squad.id,
    );

    return {
      id: squad.id,
      name: squad.name,
      ageGroup: squad.age_group,
      players: playerIds.length,
      attendance: attendanceRate(records),
      trend: attendanceTrend(records),
      results: results.get(squad.id) ?? {
        won: 0,
        lost: 0,
        setsWon: 0,
        setsLost: 0,
        setRatio: null,
      },
      ratingChange: overallRatingChange(changesBySquad.get(squad.id) ?? []),
    };
  });

  const categoryChanges = [...changesBySquad.values()].flat();

  const review: DashboardReview[] = playersForReview(
    (playerRows ?? []).map((player) => ({
      playerId: player.id,
      attendance: attendanceRate(attendanceByPlayer.get(player.id) ?? []),
      falling: fallingRating(sessionsByPlayer.get(player.id) ?? []),
    })),
  ).map((flag) => ({
    ...flag,
    name: nameOf.get(flag.playerId) ?? "",
    attendance: attendanceRate(attendanceByPlayer.get(flag.playerId) ?? []),
  }));

  const squadsByCoach = new Map<string, string[]>();
  for (const assignment of assignmentRows ?? []) {
    if (assignment.squads?.name) {
      push(squadsByCoach, assignment.coach_id, assignment.squads.name);
    }
  }

  const practicesByCoach = new Map<string, string[]>();
  for (const practice of practiceRows ?? []) {
    push(practicesByCoach, practice.created_by, practice.starts_at);
  }

  const ratingsByCoach = new Map<string, string[]>();
  for (const row of sessionRows ?? []) {
    push(ratingsByCoach, row.coach_id, row.rated_on);
  }

  const matchesByCoach = new Map<string, string[]>();
  for (const match of matchRows ?? []) {
    push(matchesByCoach, match.created_by, match.created_at);
  }

  const coaches = coachActivity(
    (coachRows ?? []).map((coach) => ({
      coachId: coach.id,
      name: coach.full_name,
      squads: squadsByCoach.get(coach.id) ?? [],
      practices: practicesByCoach.get(coach.id) ?? [],
      ratings: ratingsByCoach.get(coach.id) ?? [],
      matches: matchesByCoach.get(coach.id) ?? [],
    })),
  );

  return {
    squads,
    totals: {
      squads: (squadRows ?? []).length,
      players: (membershipRows ?? []).length,
      practices: practiceById.size,
      matches: finished.length,
      attendance: attendanceRate(attendance),
      trend: attendanceTrend(attendance),
    },
    categories: (categoryRows ?? []).map((category) => ({
      id: category.id,
      name: category.name,
    })),
    categoryChanges,
    review,
    coaches,
  };
}

function categoryChangesFor(
  squadId: string,
  playerIds: readonly string[],
  sessionsByPlayer: Map<string, RatingSession[]>,
): CategoryChange[] {
  return ratingChangeByCategory([
    {
      squadId,
      players: playerIds.map((playerId) => ({
        playerId,
        sessions: sessionsByPlayer.get(playerId) ?? [],
      })),
    },
  ]);
}
