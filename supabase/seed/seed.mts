// Seeds the demo academy. Safe to run again: it clears the demo data first and
// rebuilds it, so the academy always comes back to the same starting point.
//
// Run with: npm run db:seed   (reads .env.local)

import { createClient } from "@supabase/supabase-js";

import {
  buildAttendance,
  buildMatchLog,
  buildRatingSessions,
} from "./history.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. Run `npm run setup` first.",
  );
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const demoPasswords = {
  director: process.env.DEMO_DIRECTOR_PASSWORD ?? "Demo1234!",
  coachU16: process.env.DEMO_COACH_U16_PASSWORD ?? "Demo1234!",
  coachU18: process.env.DEMO_COACH_U18_PASSWORD ?? "Demo1234!",
  player: process.env.DEMO_PLAYER_PASSWORD ?? "Demo1234!",
};

const INTERNAL_DOMAIN = "sideout.local";

type SquadSeed = {
  name: string;
  ageGroup: string;
  coach: { username: string; fullName: string };
  birthYear: number;
  players: string[];
};

const squads: SquadSeed[] = [
  {
    name: "U14",
    ageGroup: "U14",
    coach: { username: "sara.u14", fullName: "Sara Khalil" },
    birthYear: 2013,
    players: [
      "Mariam Al-Amri",
      "Yousef Rahman",
      "Hala Fahmy",
      "Zaid Odeh",
      "Rana Habib",
      "Ali Safar",
      "Dana Aziz",
      "Faris Nabil",
      "Salma Idris",
      "Tareq Yassin",
      "Lina Barakat",
      "Bilal Marwan",
    ],
  },
  {
    name: "U16",
    ageGroup: "U16",
    coach: { username: "omar.u16", fullName: "Omar Haddad" },
    birthYear: 2011,
    players: [
      "Noura Salem",
      "Kareem Fadel",
      "Aisha Nasser",
      "Hamza Khalid",
      "Jana Rami",
      "Sami Mansour",
      "Layla Ziad",
      "Adam Shaker",
      "Rima Adel",
      "Yara Faisal",
      "Malik Hussein",
      "Tia Karim",
      "Ola Mahmoud",
      "Zain Abbas",
    ],
  },
  {
    name: "U18",
    ageGroup: "U18",
    coach: { username: "layla.u18", fullName: "Layla Mansour" },
    birthYear: 2009,
    players: [
      "Farah Saleh",
      "Nadim Ayoub",
      "Sara Wahid",
      "Bassel Hatem",
      "Dima Nabil",
      "Rakan Adel",
      "Hiba Samir",
      "Mazen Fouad",
      "Lama Jaber",
      "Issa Nader",
      "Reem Tariq",
      "Fadi Zuhair",
    ],
  },
  {
    name: "Senior",
    ageGroup: "Senior",
    coach: { username: "hassan.senior", fullName: "Hassan Nasser" },
    birthYear: 2005,
    players: [
      "Karim Saleh",
      "Amal Rashid",
      "Yazan Kamal",
      "Noor Hamdan",
      "Rami Nabil",
      "Sana Qasim",
      "Firas Adel",
      "Maya Nasser",
      "Tamer Khalil",
      "Layan Fares",
      "Adel Mansour",
      "Huda Sami",
    ],
  },
];

// The two newest U16 players start without an account, so the demo can show the
// director and the coach creating one.
const playersWithoutAccount = new Set(["Ola Mahmoud", "Zain Abbas"]);

const positions = [
  "outside_hitter",
  "middle_blocker",
  "setter",
  "opposite",
  "libero",
  "defensive_specialist",
];

const hands = ["right", "right", "right", "left"];

const demoPlayerName = "Noura Salem";

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function birthDate(birthYear: number, index: number): string {
  const month = String((index % 12) + 1).padStart(2, "0");
  const day = String(((index * 3) % 27) + 1).padStart(2, "0");

  return `${birthYear}-${month}-${day}`;
}

async function clearDemoData() {
  const tables: [string, string][] = [
    ["matches", "created_at"],
    ["practice_plan_items", "created_at"],
    ["practice_plans", "created_at"],
    ["drills", "created_at"],
    ["announcements", "created_at"],
    ["events", "created_at"],
    ["courts", "created_at"],
    ["squad_memberships", "created_at"],
    ["coach_assignments", "created_at"],
    ["players", "created_at"],
    ["squads", "created_at"],
    ["academy", "created_at"],
    ["rubric_categories", "created_at"],
  ];

  for (const [table, column] of tables) {
    const { error } = await admin
      .from(table)
      .delete()
      .not(column, "is", null);

    if (error) {
      throw new Error(`Could not clear ${table}: ${error.message}`);
    }
  }

  let page = 1;

  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });

    if (error) {
      throw new Error(`Could not list the demo accounts: ${error.message}`);
    }
    const demoUsers = data.users.filter((user) =>
      user.email?.endsWith(`@${INTERNAL_DOMAIN}`),
    );
    for (const user of demoUsers) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);

      if (deleteError) {
        throw new Error(
          `Could not delete demo account ${user.email}: ${deleteError.message}`,
        );
      }
    }

    if (data.users.length < 200) {
      break;
    }

    page += 1;
  }
}

async function createAccount(input: {
  username: string;
  fullName: string;
  role: "director" | "coach" | "player";
  password: string;
  mustChangePassword: boolean;
}): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email: `${input.username}@${INTERNAL_DOMAIN}`,
    password: input.password,
    email_confirm: true,
  });

  if (error || !data.user) {
    throw new Error(
      `Could not create ${input.username}: ${error?.message ?? "no user"}`,
    );
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    role: input.role,
    username: input.username,
    full_name: input.fullName,
    must_change_password: input.mustChangePassword,
  });

  if (profileError) {
    throw new Error(
      `Could not create the profile for ${input.username}: ${profileError.message}`,
    );
  }

  return data.user.id;
}

async function main() {
  console.log("Clearing the previous demo data…");
  await clearDemoData();

  console.log("Creating the academy…");
  const { error: academyError } = await admin.from("academy").insert({
    name: "Sideout Academy",
    season_start: "2026-09-01",
    season_end: "2027-06-30",
  });

  if (academyError) {
    throw new Error(`Could not create the academy: ${academyError.message}`);
  }

  console.log("Creating the director account…");
  await createAccount({
    username: "director",
    fullName: "Reem Al-Harbi",
    role: "director",
    password: demoPasswords.director,
    mustChangePassword: false,
  });

  type SeededSquad = {
    id: string;
    name: string;
    coachId: string;
    roster: { id: string; name: string; position: string }[];
  };

  const seededSquads: SeededSquad[] = [];

  const usedUsernames = new Set(["director"]);

  for (const squad of squads) {
    const { data: createdSquad, error: squadError } = await admin
      .from("squads")
      .insert({ name: squad.name, age_group: squad.ageGroup })
      .select("id")
      .single();

    if (squadError || !createdSquad) {
      throw new Error(
        `Could not create squad ${squad.name}: ${squadError?.message ?? ""}`,
      );
    }

    const isDemoCoach =
      squad.coach.username === "omar.u16" || squad.coach.username === "layla.u18";
    const coachPassword =
      squad.coach.username === "omar.u16"
        ? demoPasswords.coachU16
        : squad.coach.username === "layla.u18"
          ? demoPasswords.coachU18
          : demoPasswords.player;

    const coachId = await createAccount({
      username: squad.coach.username,
      fullName: squad.coach.fullName,
      role: "coach",
      password: coachPassword,
      mustChangePassword: !isDemoCoach,
    });

    usedUsernames.add(squad.coach.username);

    const { error: assignmentError } = await admin
      .from("coach_assignments")
      .insert({ coach_id: coachId, squad_id: createdSquad.id });

    if (assignmentError) {
      throw new Error(
        `Could not assign the coach of ${squad.name}: ${assignmentError.message}`,
      );
    }

    const roster: SeededSquad["roster"] = [];

    for (const [index, playerName] of squad.players.entries()) {
      const { data: player, error: playerError } = await admin
        .from("players")
        .insert({
          full_name: playerName,
          jersey_number: index + 1,
          primary_position: positions[index % positions.length],
          dominant_hand: hands[index % hands.length],
          date_of_birth: birthDate(squad.birthYear, index),
          height_cm: 158 + ((index * 3) % 34),
        })
        .select("id")
        .single();

      if (playerError || !player) {
        throw new Error(
          `Could not create ${playerName}: ${playerError?.message ?? ""}`,
        );
      }

      const { error: membershipError } = await admin
        .from("squad_memberships")
        .insert({
          player_id: player.id,
          squad_id: createdSquad.id,
          start_date: "2026-09-01",
        });

      if (membershipError) {
        throw new Error(
          `Could not add ${playerName} to ${squad.name}: ${membershipError.message}`,
        );
      }
      roster.push({
        id: player.id,
        name: playerName,
        position: positions[index % positions.length]!,
      });

      if (playersWithoutAccount.has(playerName)) {
        continue;
      }

      const base = `${slug(playerName).split(".")[0]}.${squad.name.toLowerCase()}`;
      let username = base;
      let suffix = 2;

      while (usedUsernames.has(username)) {
        username = `${base}${suffix}`;
        suffix += 1;
      }

      usedUsernames.add(username);

      const playerId = await createAccount({
        username,
        fullName: playerName,
        role: "player",
        password: demoPasswords.player,
        mustChangePassword: playerName !== demoPlayerName,
      });

      const { error: linkError } = await admin
        .from("players")
        .update({ user_id: playerId })
        .eq("id", player.id);

      if (linkError) {
        throw new Error(
          `Could not link the account of ${playerName}: ${linkError.message}`,
        );
      }
    }

    seededSquads.push({
      id: createdSquad.id,
      name: squad.name,
      coachId,
      roster,
    });
  }

  console.log("Creating the rating rubric and demo ratings…");

  const { data: categories, error: rubricError } = await admin
    .from("rubric_categories")
    .insert([
      {
        name: "Serving",
        description: "Placement, pace and consistency from the service line.",
        level_descriptions: {
          "1": "Pushes the ball over and misses often.",
          "5": "Serves in with a plan, misses under pressure.",
          "10": "Places a hard, flat serve at will.",
        },
        sort_order: 1,
      },
      {
        name: "Passing",
        description: "First contact and platform control.",
        level_descriptions: {
          "1": "Ball goes anywhere but the setter.",
          "5": "Playable pass, setter has to move.",
          "10": "Perfect pass to the setter most of the time.",
        },
        sort_order: 2,
      },
      {
        name: "Setting",
        description: "Hands, tempo and decisions.",
        level_descriptions: {
          "1": "Inconsistent hands, predictable choices.",
          "5": "Clean sets to the outside, slow to the middle.",
          "10": "Runs the whole offence at tempo.",
        },
        sort_order: 3,
      },
      {
        name: "Attacking",
        description: "Approach, swing and shot selection.",
        level_descriptions: {
          "1": "Hits into the block or out.",
          "5": "Scores on good sets, struggles against a block.",
          "10": "Scores from anywhere against a set block.",
        },
        sort_order: 4,
      },
      {
        name: "Blocking",
        description: "Footwork, hands and reading the setter.",
        level_descriptions: {
          "1": "Late to the pin, hands apart.",
          "5": "Closes the block on the outside.",
          "10": "Reads and closes every attack.",
        },
        sort_order: 5,
      },
      {
        name: "Defence",
        description: "Reading, movement and dig quality.",
        level_descriptions: {
          "1": "Reacts late, ball dies.",
          "5": "Digs what comes straight at them.",
          "10": "Controls hard attacks to the setter.",
        },
        sort_order: 6,
      },
      {
        name: "Court awareness",
        description: "Positions, transitions and reading the game.",
        level_descriptions: {
          "1": "Out of position after the first contact.",
          "5": "Correct base, slow transitions.",
          "10": "Anticipates the next two contacts.",
        },
        sort_order: 7,
      },
      {
        name: "Attitude",
        description: "Effort, communication and response to mistakes.",
        level_descriptions: {
          "1": "Drops after an error.",
          "5": "Works hard, quiet on court.",
          "10": "Lifts the team after every rally.",
        },
        sort_order: 8,
      },
    ])
    .select("id, sort_order");

  if (rubricError || !categories) {
    throw new Error(
      `Could not create the rubric: ${rubricError?.message ?? ""}`,
    );
  }

  console.log("Creating a starting lineup for every squad…");

  const startersFor = new Map<string, string[]>();
  const lineupFor = new Map<string, string>();

  for (const squad of seededSquads) {
    const libero = squad.roster.find((player) => player.position === "libero");
    const setter = squad.roster.find((player) => player.position === "setter");

    if (!libero || !setter) {
      throw new Error(
        `The ${squad.name} demo lineup needs a setter and a libero`,
      );
    }

    const starters = [
      setter,
      ...squad.roster.filter(
        (player) => player.id !== setter.id && player.id !== libero.id,
      ),
    ]
      .slice(0, 6)
      .map((player) => player.id);

    const { data: lineup, error: lineupError } = await admin
      .from("lineups")
      .insert({
        squad_id: squad.id,
        name: "Starting six",
        system: "5-1",
        positions: Object.fromEntries(
          starters.map((playerId, index) => [String(index + 1), playerId]),
        ),
        setter_ids: [setter.id],
        libero_id: libero.id,
        created_by: squad.coachId,
      })
      .select("id")
      .single();

    if (lineupError || !lineup) {
      throw new Error(
        `Could not create the ${squad.name} lineup: ${lineupError?.message ?? ""}`,
      );
    }

    startersFor.set(squad.name, starters);
    lineupFor.set(squad.name, lineup.id);
  }

  const ratingDates = ["2026-09-15", "2026-10-20", "2026-11-25"];
  const fallingPlayers = new Set([
    "Malik Hussein",
    "Bilal Marwan",
    "Fadi Zuhair",
  ]);

  const plannedSessions = seededSquads.flatMap((squad) =>
    buildRatingSessions(
      squad.roster.map((player) => ({
        playerId: player.id,
        falling: fallingPlayers.has(player.name),
      })),
      categories.map((category) => category.id),
      ratingDates,
    ).map((session) => ({ ...session, coachId: squad.coachId })),
  );

  const { data: sessionRows, error: sessionError } = await admin
    .from("rating_sessions")
    .insert(
      plannedSessions.map((session) => ({
        player_id: session.playerId,
        coach_id: session.coachId,
        rated_on: session.ratedOn,
      })),
    )
    .select("id, player_id, rated_on");

  if (sessionError || !sessionRows) {
    throw new Error(
      `Could not create the demo rating sessions: ${sessionError?.message ?? ""}`,
    );
  }

  const sessionIdOf = new Map(
    sessionRows.map((row) => [`${row.player_id}:${row.rated_on}`, row.id]),
  );

  const scoreRows = plannedSessions.flatMap((session) => {
    const sessionId = sessionIdOf.get(`${session.playerId}:${session.ratedOn}`);
    if (!sessionId) return [];

    return session.scores.map((score) => ({
      session_id: sessionId,
      category_id: score.categoryId,
      score: score.score,
    }));
  });

  for (let index = 0; index < scoreRows.length; index += 200) {
    const { error: scoreError } = await admin
      .from("ratings")
      .insert(scoreRows.slice(index, index + 200));

    if (scoreError) {
      throw new Error(`Could not save the demo scores: ${scoreError.message}`);
    }
  }

  const { data: demoPlayer } = await admin
    .from("players")
    .select("id")
    .eq("full_name", demoPlayerName)
    .single();

  const { data: demoCoach } = await admin
    .from("profiles")
    .select("id")
    .eq("username", "omar.u16")
    .single();

  if (demoPlayer && demoCoach) {
    const { error: noteError } = await admin.from("notes").insert([
      {
        player_id: demoPlayer.id,
        author_id: demoCoach.id,
        visibility: "shared",
        body: "Reading the block much better since October; keep working on the cut shot.",
      },
      {
        player_id: demoPlayer.id,
        author_id: demoCoach.id,
        visibility: "private",
        body: "Confidence drops after a missed serve. Talk before the next match.",
      },
    ]);

    if (noteError) {
      throw new Error(`Could not save the demo notes: ${noteError.message}`);
    }
  }

  console.log("Creating the courts, the calendar and the announcements…");

  const { data: courtRows, error: courtError } = await admin
    .from("courts")
    .insert([{ name: "Court 1" }, { name: "Court 2" }])
    .select("id, name");

  if (courtError || !courtRows || courtRows.length < 2) {
    throw new Error(`Could not create the courts: ${courtError?.message ?? ""}`);
  }

  const { data: squadRows, error: squadRowsError } = await admin
    .from("squads")
    .select("id, name");

  if (squadRowsError || !squadRows) {
    throw new Error(
      `Could not read the squads: ${squadRowsError?.message ?? ""}`,
    );
  }

  const { data: staffRows } = await admin
    .from("profiles")
    .select("id, username")
    .in("username", ["director", "omar.u16", "layla.u18"]);

  const staffId = (username: string) =>
    staffRows?.find((row) => row.username === username)?.id;
  const squadId = (name: string) =>
    squadRows.find((row) => row.name === name)?.id;

  const directorId = staffId("director");
  const u16CoachId = staffId("omar.u16");
  const u18CoachId = staffId("layla.u18");
  const u14 = squadId("U14");
  const u16 = squadId("U16");
  const u18 = squadId("U18");
  const courtOne = courtRows.find((row) => row.name === "Court 1")?.id;
  const courtTwo = courtRows.find((row) => row.name === "Court 2")?.id;

  if (
    !directorId ||
    !u16CoachId ||
    !u18CoachId ||
    !u14 ||
    !u16 ||
    !u18 ||
    !courtOne ||
    !courtTwo
  ) {
    throw new Error("The demo calendar needs the squads, coaches and courts");
  }

  console.log("Creating the drill library and a demo practice plan…");

  const { data: drillRows, error: drillError } = await admin
    .from("drills")
    .insert([
      {
        name: "Dynamic warm-up",
        description:
          "Jog, high knees, shoulder rolls and lunges. Raises the heart rate before the ball work.",
        skill_focus: "team_play",
        level: "beginner",
        duration_min: 10,
        min_players: 6,
        equipment: "",
        created_by: directorId,
      },
      {
        name: "Serve to the zones",
        description:
          "Players serve to zones 1, 5 and 6 marked with cones. Ten serves each, then rotate.",
        skill_focus: "serve",
        level: "beginner",
        duration_min: 15,
        min_players: 4,
        equipment: "Cones, 12 balls",
        created_by: directorId,
      },
      {
        name: "Float serve targets",
        description:
          "Short float serve to the seam between the setter and the outside hitter.",
        skill_focus: "serve",
        level: "advanced",
        duration_min: 20,
        min_players: 4,
        equipment: "Balls, target mats",
        created_by: u16CoachId,
      },
      {
        name: "Partner passing",
        description:
          "Pass to the partner's target zone, alternating free balls and driven balls.",
        skill_focus: "reception",
        level: "beginner",
        duration_min: 15,
        min_players: 2,
        equipment: "Balls",
        created_by: directorId,
      },
      {
        name: "Serve-receive transition",
        description:
          "Six servers against a receiving line: pass, set, attack, then sprint back to base.",
        skill_focus: "reception",
        level: "advanced",
        duration_min: 25,
        min_players: 8,
        equipment: "Balls, net",
        created_by: u16CoachId,
      },
      {
        name: "Setter footwork",
        description:
          "Block to block footwork patterns, then repeat with a live pass and a back set.",
        skill_focus: "setting",
        level: "intermediate",
        duration_min: 15,
        min_players: 2,
        equipment: "Balls",
        created_by: u18CoachId,
      },
      {
        name: "Hitting lines",
        description:
          "Approach and swing down the line, cross court and to the deep corner.",
        skill_focus: "attack",
        level: "intermediate",
        duration_min: 20,
        min_players: 4,
        equipment: "Balls, cones",
        created_by: u18CoachId,
      },
      {
        name: "Block and cover",
        description:
          "Two blockers close the seam while the back row covers the block deflection.",
        skill_focus: "block",
        level: "advanced",
        duration_min: 20,
        min_players: 6,
        equipment: "Net, balls",
        created_by: u18CoachId,
      },
      {
        name: "Defence scramble",
        description:
          "Coach spikes to random spots; players dive and dig the ball back to the setter.",
        skill_focus: "defense",
        level: "intermediate",
        duration_min: 15,
        min_players: 4,
        equipment: "Balls, net",
        created_by: u16CoachId,
      },
      {
        name: "Cool-down stretch",
        description:
          "Slow static stretching and a two-minute review of the session's focus.",
        skill_focus: "team_play",
        level: "beginner",
        duration_min: 10,
        min_players: 1,
        equipment: "",
        created_by: directorId,
      },
    ])
    .select("id, name");

  if (drillError || !drillRows) {
    throw new Error(
      `Could not create the demo drills: ${drillError?.message ?? ""}`,
    );
  }

  const drillId = (name: string) => {
    const drill = drillRows.find((row) => row.name === name);

    if (!drill) {
      throw new Error(`The demo plan needs the ${name} drill`);
    }

    return drill.id;
  };

  const { data: planRow, error: planError } = await admin
    .from("practice_plans")
    .insert({
      squad_id: u16,
      name: "Serving and reception",
      created_by: u16CoachId,
    })
    .select("id")
    .single();

  if (planError || !planRow) {
    throw new Error(
      `Could not create the demo plan: ${planError?.message ?? ""}`,
    );
  }

  const planItems: { block: string; drill: string; duration: number }[] = [
    { block: "warm_up", drill: "Dynamic warm-up", duration: 10 },
    { block: "technical", drill: "Serve to the zones", duration: 15 },
    { block: "technical", drill: "Partner passing", duration: 15 },
    { block: "game", drill: "Serve-receive transition", duration: 25 },
    { block: "cool_down", drill: "Cool-down stretch", duration: 10 },
  ];

  const { error: planItemError } = await admin
    .from("practice_plan_items")
    .insert(
      planItems.map((item, index) => ({
        plan_id: planRow.id,
        drill_id: drillId(item.drill),
        block: item.block,
        sort_order: index,
        duration_min: item.duration,
      })),
    );

  if (planItemError) {
    throw new Error(
      `Could not create the demo plan items: ${planItemError.message}`,
    );
  }

  // The calendar starts on the next Monday, so the demo always has a full week.
  const nextMonday = new Date();
  nextMonday.setUTCDate(
    nextMonday.getUTCDate() + ((8 - nextMonday.getUTCDay()) % 7 || 7),
  );
  const monday = nextMonday.toISOString().slice(0, 10);
  const saturdayDate = new Date(nextMonday.getTime() + 5 * 86_400_000);
  const saturday = saturdayDate.toISOString().slice(0, 10);
  const friday = new Date(nextMonday.getTime() + 4 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const at = (day: string, time: string) => `${day}T${time}:00+03:00`;

  const { data: eventRows, error: eventError } = await admin
    .from("events")
    .insert([
      {
        squad_id: u14,
        type: "practice",
        court_id: courtOne,
        starts_at: at(monday, "16:00"),
        ends_at: at(monday, "18:00"),
        created_by: directorId,
      },
      {
        squad_id: u16,
        type: "practice",
        court_id: courtTwo,
        starts_at: at(monday, "16:00"),
        ends_at: at(monday, "18:00"),
        created_by: u16CoachId,
      },
      {
        squad_id: u18,
        type: "practice",
        court_id: courtOne,
        starts_at: at(monday, "18:00"),
        ends_at: at(monday, "20:00"),
        created_by: u18CoachId,
      },
      {
        squad_id: u16,
        type: "match",
        court_id: null,
        starts_at: at(saturday, "17:00"),
        ends_at: at(saturday, "19:00"),
        created_by: u16CoachId,
      },
      {
        squad_id: u14,
        type: "other",
        court_id: courtTwo,
        // A camp that runs over two days, so the calendar has a multi-day event.
        starts_at: at(friday, "09:00"),
        ends_at: at(saturday, "13:00"),
        created_by: directorId,
      },
    ])
    .select("id, squad_id, type");

  if (eventError || !eventRows) {
    throw new Error(`Could not create the demo events: ${eventError?.message ?? ""}`);
  }

  const practiceOf = (squad: string) => {
    const event = eventRows.find(
      (row) => row.squad_id === squad && row.type === "practice",
    );

    if (!event) {
      throw new Error("The demo needs a practice for every squad");
    }

    return event.id;
  };

  // The U16 practice runs the plan, so the coach can open the plan from the event.
  const { error: linkError } = await admin
    .from("events")
    .update({ practice_plan_id: planRow.id })
    .eq("id", practiceOf(u16));

  if (linkError) {
    throw new Error(
      `Could not link the demo plan to its practice: ${linkError.message}`,
    );
  }

  console.log("Creating the past practices and their attendance…");

  const thisMonday = new Date();
  thisMonday.setUTCHours(0, 0, 0, 0);
  thisMonday.setUTCDate(
    thisMonday.getUTCDate() - ((thisMonday.getUTCDay() + 6) % 7),
  );

  const pastDay = (offset: number) => {
    const day = new Date(thisMonday);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  };

  const practiceWeeks = 6;
  const practiceHistory: {
    squad: string;
    eventId: string;
    startsAt: string;
  }[] = [];

  for (let week = 1; week <= practiceWeeks; week += 1) {
    const slots = [
      { squad: "U14", day: pastDay(-7 * week), court: courtOne, start: "16:00", end: "18:00" },
      { squad: "U16", day: pastDay(-7 * week), court: courtTwo, start: "16:00", end: "18:00" },
      { squad: "U18", day: pastDay(-7 * week), court: courtOne, start: "18:00", end: "20:00" },
      { squad: "Senior", day: pastDay(-7 * week + 2), court: courtTwo, start: "18:00", end: "20:00" },
    ];

    for (const slot of slots) {
      const squad = seededSquads.find((row) => row.name === slot.squad);

      if (!squad) {
        throw new Error(`The demo needs a ${slot.squad} squad`);
      }

      const startsAt = at(slot.day, slot.start);
      const { data: practice, error: practiceError } = await admin
        .from("events")
        .insert({
          squad_id: squad.id,
          type: "practice",
          court_id: slot.court,
          starts_at: startsAt,
          ends_at: at(slot.day, slot.end),
          created_by: squad.coachId,
        })
        .select("id")
        .single();

      if (practiceError || !practice) {
        throw new Error(
          `Could not create the ${slot.squad} practice: ${practiceError?.message ?? ""}`,
        );
      }

      practiceHistory.push({
        squad: slot.squad,
        eventId: practice.id,
        startsAt,
      });
    }
  }

  const weakAttenders = new Set(["Malik Hussein", "Bilal Marwan"]);

  for (const squad of seededSquads) {
    const practices = practiceHistory
      .filter((entry) => entry.squad === squad.name)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const records = buildAttendance(
      squad.roster.map((player) => ({
        playerId: player.id,
        weak: weakAttenders.has(player.name),
      })),
      practices.length,
    );

    const rows = records.flatMap((record) => {
      const practice = practices[record.practice];
      if (!practice) return [];

      return [
        {
          event_id: practice.eventId,
          player_id: record.playerId,
          status: record.status,
          recorded_by: squad.coachId,
        },
      ];
    });

    if (rows.length === 0) continue;

    const { error: attendanceError } = await admin
      .from("attendance")
      .insert(rows);

    if (attendanceError) {
      throw new Error(
        `Could not record the ${squad.name} attendance: ${attendanceError.message}`,
      );
    }
  }

  console.log("Creating the finished matches and their event logs…");

  type MatchSeed = {
    squad: string;
    opponent: string;
    opponentSquad?: string;
    sets: [number, number][];
    setPoints?: number;
    firstServe: "us" | "them";
    seed: number;
  };

  const matchSeeds: MatchSeed[] = [
    { squad: "U16", opponent: "Al Hilal U16", sets: [[25, 20], [25, 22]], firstServe: "us", seed: 11 },
    { squad: "U18", opponent: "Al Hilal U18", sets: [[25, 18], [25, 19]], firstServe: "them", seed: 12 },
    { squad: "U14", opponent: "Al Hilal U14", sets: [[21, 18], [21, 19]], setPoints: 21, firstServe: "us", seed: 13 },
    { squad: "Senior", opponent: "Al Hilal Senior", sets: [[25, 23], [22, 25], [15, 11]], firstServe: "them", seed: 14 },
    { squad: "U16", opponent: "Al Nassr U16", sets: [[23, 25], [25, 18], [15, 12]], firstServe: "them", seed: 15 },
    { squad: "U18", opponent: "Al Nassr U18", sets: [[22, 25], [20, 25]], firstServe: "us", seed: 16 },
    { squad: "U14", opponent: "Al Nassr U14", sets: [[18, 21], [19, 21]], setPoints: 21, firstServe: "us", seed: 17 },
    { squad: "U16", opponent: "Riyadh Select", sets: [[19, 25], [22, 25]], firstServe: "us", seed: 18 },
    { squad: "U18", opponent: "Riyadh Select", sets: [[25, 23], [23, 25], [15, 10]], firstServe: "them", seed: 19 },
    { squad: "U16", opponent: "U18 squad", opponentSquad: "U18", sets: [[25, 21], [21, 25], [15, 13]], firstServe: "them", seed: 20 },
  ];

  for (const [index, match] of matchSeeds.entries()) {
    const squad = seededSquads.find((row) => row.name === match.squad);
    const opponentSquad = match.opponentSquad
      ? seededSquads.find((row) => row.name === match.opponentSquad)
      : undefined;
    const lineupId = lineupFor.get(match.squad);
    const opponentLineupId = opponentSquad
      ? lineupFor.get(opponentSquad.name)
      : undefined;
    const starters = startersFor.get(match.squad);

    if (!squad || !lineupId || !starters) {
      throw new Error(`The ${match.squad} match needs a squad and a lineup`);
    }

    const day = pastDay(5 - 7 * (index + 1));
    const startsAt = at(day, "17:00");
    const endsAt = at(day, "19:00");

    const { data: fixture, error: fixtureError } = await admin
      .from("events")
      .insert({
        squad_id: squad.id,
        type: "match",
        court_id: null,
        starts_at: startsAt,
        ends_at: endsAt,
        created_by: squad.coachId,
      })
      .select("id")
      .single();

    if (fixtureError || !fixture) {
      throw new Error(
        `Could not create the ${match.squad} fixture: ${fixtureError?.message ?? ""}`,
      );
    }

    const log = buildMatchLog({
      lineupId,
      opponentLineupId,
      bestOf: 3,
      setPoints: match.setPoints ?? 25,
      firstServe: match.firstServe,
      sets: match.sets,
      starters,
      seed: match.seed,
    });

    const { data: createdMatch, error: matchError } = await admin
      .from("matches")
      .insert({
        squad_id: squad.id,
        lineup_id: lineupId,
        opponent_squad_id: opponentSquad?.id ?? null,
        opponent_lineup_id: opponentLineupId ?? null,
        opponent_name: opponentSquad ? null : match.opponent,
        event_id: fixture.id,
        best_of: 3,
        set_points: match.setPoints ?? 25,
        first_serve: match.firstServe,
        status: "finished",
        created_by: squad.coachId,
        created_at: startsAt,
        ended_at: endsAt,
      })
      .select("id")
      .single();

    if (matchError || !createdMatch) {
      throw new Error(
        `Could not create the ${match.squad} match: ${matchError?.message ?? ""}`,
      );
    }

    const startedAt = new Date(startsAt).getTime();
    const { error: logError } = await admin.from("match_events").insert(
      log.events.map((entry, seq) => ({
        match_id: createdMatch.id,
        seq: seq + 1,
        type: entry.event.type,
        payload: entry.event,
        created_by: squad.coachId,
        created_at: new Date(startedAt + (seq + 1) * 60_000).toISOString(),
      })),
    );

    if (logError) {
      throw new Error(
        `Could not write the ${match.squad} match log: ${logError.message}`,
      );
    }

    const totals = Object.entries(log.state.totals).map(
      ([playerId, counts]) => ({
        match_id: createdMatch.id,
        player_id: playerId,
        totals: counts,
      }),
    );

    if (totals.length > 0) {
      const { error: totalsError } = await admin
        .from("match_player_totals")
        .insert(totals);

      if (totalsError) {
        throw new Error(
          `Could not write the ${match.squad} match totals: ${totalsError.message}`,
        );
      }
    }
  }

  const { error: announcementError } = await admin
    .from("announcements")
    .insert([
      {
        squad_id: null,
        author_id: directorId,
        body: "Season photos are on Saturday after training. Full kit, please.",
        pinned: true,
      },
      {
        squad_id: u16,
        author_id: u16CoachId,
        body: "Bring your own water bottle to every practice this month.",
        pinned: false,
      },
    ]);

  if (announcementError) {
    throw new Error(
      `Could not create the demo announcements: ${announcementError.message}`,
    );
  }

  const playerCount = squads.reduce(
    (total, squad) => total + squad.players.length,
    0,
  );

  console.log(
    `Seeded ${squads.length} squads, ${playerCount} players, ${drillRows.length} drills,`,
    `${practiceHistory.length} past practices, ${matchSeeds.length} finished matches`,
    "and one practice plan.",
  );
  console.log("Demo logins: director, omar.u16, layla.u18, noura.u16");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
