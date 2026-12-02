import { describe, expect, it } from "vitest";

import { eventSchema } from "@/features/schedule/schemas";

const base = {
  squadId: "11111111-1111-4111-8111-111111111111",
  type: "practice",
  courtId: null,
  practicePlanId: null,
  startsAt: "2026-12-01T10:00",
  endsAt: "2026-12-01T11:30",
};

describe("event schema", () => {
  it("accepts a practice without a plan", () => {
    expect(eventSchema.safeParse(base).success).toBe(true);
  });

  it("accepts a practice that runs a plan", () => {
    const parsed = eventSchema.safeParse({
      ...base,
      practicePlanId: "22222222-2222-4222-8222-222222222222",
    });

    expect(parsed.success).toBe(true);
  });

  it("accepts a match without a plan", () => {
    const parsed = eventSchema.safeParse({ ...base, type: "match" });

    expect(parsed.success).toBe(true);
  });

  it("rejects a plan id that is not an id", () => {
    expect(
      eventSchema.safeParse({ ...base, practicePlanId: "tuesday" }).success,
    ).toBe(false);
  });
});
