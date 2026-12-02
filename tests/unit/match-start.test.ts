import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const setup = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => setup()),
}));

import { redirect } from "next/navigation";

import { startMatch } from "@/features/match/actions";

type Failure = { code: string; message: string };
type EventRow = { id: string; squad_id: string; type: string };

const ourLineup = crypto.randomUUID();
const opponentLineup = crypto.randomUUID();
const fixtureId = crypto.randomUUID();

const lineups = [
  { id: ourLineup, squad_id: "s1" },
  { id: opponentLineup, squad_id: "s1" },
];

const fixture: EventRow = { id: fixtureId, squad_id: "s1", type: "match" };

const input = {
  locale: "en",
  lineupId: ourLineup,
  opponentLineupId: opponentLineup,
  bestOf: 3,
  setPoints: 25,
  firstServe: "us",
};

/** A stand-in for the Supabase client, one chain per table the action uses. */
function fakeClient({
  matchError = null,
  eventError = null,
  event = fixture as EventRow | null,
  linked = null as { id: string } | null,
}: {
  matchError?: Failure | null;
  eventError?: Failure | null;
  event?: EventRow | null;
  linked?: { id: string } | null;
} = {}) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "coach" } } }) },
    from(table: string) {
      if (table === "lineups") {
        return {
          select: () => ({ in: async () => ({ data: lineups, error: null }) }),
        };
      }

      if (table === "events") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: event, error: null }),
            }),
          }),
        };
      }

      if (table === "matches") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: linked, error: null }),
            }),
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: matchError ? null : { id: "m1" },
                error: matchError,
              }),
            }),
          }),
        };
      }

      if (table === "match_events") {
        return { insert: async () => ({ error: eventError }) };
      }

      throw new Error(`unexpected table: ${table}`);
    },
  };
}

describe("starting a match", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("says the match tables are missing when the database is not migrated", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({
        matchError: {
          code: "PGRST205",
          message: "Could not find the table 'public.matches' in the schema cache",
        },
      }),
    );

    await expect(startMatch(input)).resolves.toEqual({ error: "notReady" });
  });

  it("says the log table is missing when the start event cannot be written", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({
        eventError: {
          code: "PGRST205",
          message:
            "Could not find the table 'public.match_events' in the schema cache",
        },
      }),
    );

    await expect(startMatch(input)).resolves.toEqual({ error: "notReady" });
  });

  it("still reports a permission failure as forbidden", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({
        matchError: { code: "42501", message: "new row violates row-level security" },
      }),
    );

    await expect(startMatch(input)).resolves.toEqual({ error: "forbidden" });
  });

  it("keeps an unexplained failure generic", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({ matchError: { code: "XX000", message: "boom" } }),
    );

    await expect(startMatch(input)).resolves.toEqual({ error: "failed" });
  });

  it("opens the new match when the insert succeeds", async () => {
    setup.mockResolvedValueOnce(fakeClient());

    await expect(startMatch(input)).rejects.toThrow("redirect:/en/matches/m1");
    expect(redirect).toHaveBeenCalledWith("/en/matches/m1");
  });
});

/** A client that keeps every row the action writes. */
function capturingClient({
  event = fixture as EventRow | null,
  linked = null as { id: string } | null,
}: {
  event?: EventRow | null;
  linked?: { id: string } | null;
} = {}) {
  const written: { table: string; row: Record<string, unknown> }[] = [];

  return {
    written,
    client: {
      auth: { getUser: async () => ({ data: { user: { id: "coach" } } }) },
      from(table: string) {
        if (table === "lineups") {
          return {
            select: () => ({
              in: async (_column: string, ids: string[]) => ({
                data: lineups.filter((lineup) => ids.includes(lineup.id)),
                error: null,
              }),
            }),
          };
        }

        if (table === "events") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: event, error: null }),
              }),
            }),
          };
        }

        if (table === "matches") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: linked, error: null }),
              }),
            }),
            insert: (row: Record<string, unknown>) => {
              written.push({ table, row });

              return {
                select: () => ({
                  single: async () => ({ data: { id: "m1" }, error: null }),
                }),
              };
            },
          };
        }

        if (table === "match_events") {
          return {
            insert: async (row: Record<string, unknown>) => {
              written.push({ table, row });

              return { error: null };
            },
          };
        }

        throw new Error(`unexpected table: ${table}`);
      },
    },
  };
}

describe("picking the opponent", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("stores the other lineup and the squad it belongs to", async () => {
    const { client, written } = capturingClient();
    setup.mockResolvedValueOnce(client);

    await expect(startMatch(input)).rejects.toThrow("redirect:/en/matches/m1");

    expect(written[0]?.row).toMatchObject({
      lineup_id: ourLineup,
      opponent_lineup_id: opponentLineup,
      opponent_squad_id: "s1",
      opponent_name: null,
    });
    expect(written[1]?.row.payload).toMatchObject({
      type: "match_started",
      opponentLineupId: opponentLineup,
    });
  });

  it("stores a team named by hand without a lineup", async () => {
    const { client, written } = capturingClient();
    setup.mockResolvedValueOnce(client);

    const againstName = { ...input, opponentLineupId: undefined };
    await expect(
      startMatch({ ...againstName, opponentName: "  Al Hilal U16 " }),
    ).rejects.toThrow("redirect:/en/matches/m1");

    expect(written[0]?.row).toMatchObject({
      lineup_id: ourLineup,
      opponent_lineup_id: null,
      opponent_squad_id: null,
      opponent_name: "Al Hilal U16",
    });
    expect(written[1]?.row.payload).toMatchObject({ type: "match_started" });
    expect(written[1]?.row.payload).not.toHaveProperty("opponentLineupId");
  });

  it("refuses the same lineup on both sides", async () => {
    await expect(
      startMatch({ ...input, opponentLineupId: ourLineup }),
    ).resolves.toEqual({ error: "invalidInput" });
    expect(setup).not.toHaveBeenCalled();
  });

  it("refuses an opponent lineup the coach cannot see", async () => {
    const { client } = capturingClient();
    setup.mockResolvedValueOnce(client);

    await expect(
      startMatch({ ...input, opponentLineupId: crypto.randomUUID() }),
    ).resolves.toEqual({ error: "forbidden" });
  });

  it("needs either a lineup or a name for the opponent", async () => {
    const ours = { ...input, opponentLineupId: undefined };

    await expect(startMatch(ours)).resolves.toEqual({ error: "invalidInput" });
    await expect(
      startMatch({ ...ours, opponentName: "   " }),
    ).resolves.toEqual({ error: "invalidInput" });
  });
});

describe("linking a scheduled fixture", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const withFixture = { ...input, eventId: fixtureId };

  it("leaves the link empty when no fixture is chosen", async () => {
    const { client, written } = capturingClient();
    setup.mockResolvedValueOnce(client);

    await expect(startMatch(input)).rejects.toThrow("redirect:/en/matches/m1");

    expect(written[0]?.row).toHaveProperty("event_id", null);
  });

  it("stores the chosen fixture on the match", async () => {
    const { client, written } = capturingClient();
    setup.mockResolvedValueOnce(client);

    await expect(startMatch(withFixture)).rejects.toThrow("redirect:/en/matches/m1");

    expect(written[0]?.row).toMatchObject({
      event_id: fixtureId,
      squad_id: "s1",
    });
  });

  it("refuses a fixture id that is not a uuid", async () => {
    await expect(
      startMatch({ ...input, eventId: "next-saturday" }),
    ).resolves.toEqual({ error: "invalidInput" });
    expect(setup).not.toHaveBeenCalled();
  });

  it("refuses a fixture the coach cannot read", async () => {
    setup.mockResolvedValueOnce(fakeClient({ event: null }));

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "forbidden" });
  });

  it("refuses a practice event", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({ event: { ...fixture, type: "practice" } }),
    );

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "invalidInput" });
  });

  it("refuses another squad's fixture", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({ event: { ...fixture, squad_id: "s2" } }),
    );

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "invalidInput" });
  });

  it("refuses a fixture that already has a match", async () => {
    setup.mockResolvedValueOnce(fakeClient({ linked: { id: "m0" } }));

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "eventTaken" });
  });

  it("reports a fixture taken between the check and the insert", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({ matchError: { code: "23505", message: "duplicate key value" } }),
    );

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "eventTaken" });
  });

  it("reports a fixture the database refuses as forbidden", async () => {
    setup.mockResolvedValueOnce(
      fakeClient({ matchError: { code: "23503", message: "foreign key violation" } }),
    );

    await expect(startMatch(withFixture)).resolves.toEqual({ error: "forbidden" });
  });
});
