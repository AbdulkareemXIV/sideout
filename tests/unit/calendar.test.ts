import { describe, expect, it } from "vitest";

import {
  dayKey,
  groupByDay,
  localDateTimeValue,
  monthGrid,
  rangeInstants,
  riyadhInstant,
  shiftKey,
  shiftMonth,
  weekDays,
} from "@/features/schedule/calendar";

describe("dayKey", () => {
  it("reads the Riyadh day, not the UTC day", () => {
    expect(dayKey("2027-01-10T20:00:00Z")).toBe("2027-01-10");
    expect(dayKey("2027-01-10T22:30:00Z")).toBe("2027-01-11");
    expect(dayKey("2027-01-10T21:00:00Z")).toBe("2027-01-11");
  });
});

describe("riyadhInstant", () => {
  it("converts a wall-clock time to an instant", () => {
    expect(riyadhInstant("2027-01-10T16:00")?.toISOString()).toBe(
      "2027-01-10T13:00:00.000Z",
    );
    expect(riyadhInstant("2027-01-10T16:00:30")?.toISOString()).toBe(
      "2027-01-10T13:00:30.000Z",
    );
  });

  it("refuses anything that is not a date and time", () => {
    expect(riyadhInstant("")).toBeNull();
    expect(riyadhInstant("2027-01-10")).toBeNull();
    expect(riyadhInstant("not a date")).toBeNull();
  });

  it("round-trips through the form value", () => {
    const instant = riyadhInstant("2027-03-05T19:30")!;

    expect(localDateTimeValue(instant.toISOString())).toBe("2027-03-05T19:30");
  });
});

describe("monthGrid", () => {
  it("covers January 2027 in whole Sunday-to-Saturday weeks", () => {
    const cells = monthGrid(2027, 0);

    expect(cells).toHaveLength(42);
    expect(cells[0]).toBe("2026-12-27");
    expect(cells.at(-1)).toBe("2027-02-06");
    expect(cells.filter((cell) => cell.startsWith("2027-01"))).toHaveLength(31);
  });

  it("drops the trailing week when the month fits in five", () => {
    const cells = monthGrid(2027, 1);

    expect(cells).toHaveLength(35);
    expect(cells[0]).toBe("2027-01-31");
    expect(cells.at(-1)).toBe("2027-03-06");
  });

  it("can start weeks on Monday instead", () => {
    expect(monthGrid(2027, 0, 1)[0]).toBe("2026-12-28");
  });
});

describe("weekDays", () => {
  it("returns the Sunday-to-Saturday week around a day", () => {
    expect(weekDays("2027-01-13")).toEqual([
      "2027-01-10",
      "2027-01-11",
      "2027-01-12",
      "2027-01-13",
      "2027-01-14",
      "2027-01-15",
      "2027-01-16",
    ]);
  });

  it("starts on Monday when asked", () => {
    expect(weekDays("2027-01-13", 1)[0]).toBe("2027-01-11");
    expect(weekDays("2027-01-13", 1).at(-1)).toBe("2027-01-17");
  });
});

describe("rangeInstants", () => {
  it("spans the first day from midnight to the last day's end", () => {
    const { from, to } = rangeInstants(["2027-01-10", "2027-01-16"]);

    expect(from.toISOString()).toBe("2027-01-09T21:00:00.000Z");
    expect(to.toISOString()).toBe("2027-01-16T20:59:59.999Z");
  });
});

describe("shiftKey and shiftMonth", () => {
  it("moves across month and year boundaries", () => {
    expect(shiftKey("2027-01-31", 1)).toBe("2027-02-01");
    expect(shiftKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("rolls the month over", () => {
    expect(shiftMonth(2027, 11, 1)).toEqual({ year: 2028, monthIndex: 0 });
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, monthIndex: 11 });
  });
});

describe("groupByDay", () => {
  it("buckets events by Riyadh day and keeps them in time order", () => {
    const groups = groupByDay([
      { id: "late", starts_at: "2027-01-11T06:00:00Z" },
      { id: "first", starts_at: "2027-01-10T14:00:00Z" },
      { id: "second", starts_at: "2027-01-10T16:00:00Z" },
      { id: "next-day", starts_at: "2027-01-10T22:30:00Z" },
    ]);

    expect(groups.map((group) => group.key)).toEqual([
      "2027-01-10",
      "2027-01-11",
    ]);
    expect(groups[0]?.items.map((item) => item.id)).toEqual([
      "first",
      "second",
    ]);
    expect(groups[1]?.items.map((item) => item.id)).toEqual([
      "next-day",
      "late",
    ]);
  });
});
