import { describe, expect, it } from "vitest";

import { eventDays, eventsByDay, groupByDay, listDay } from "@/features/schedule/calendar";

/** Friday 09:00 to Saturday 13:00 in Riyadh, a two-day camp. */
const camp = {
  id: "camp",
  starts_at: "2027-02-12T06:00:00Z",
  ends_at: "2027-02-13T10:00:00Z",
};

const week = [
  "2027-02-08",
  "2027-02-09",
  "2027-02-10",
  "2027-02-11",
  "2027-02-12",
  "2027-02-13",
  "2027-02-14",
];

describe("eventDays", () => {
  it("covers every Riyadh day an event runs on", () => {
    expect(eventDays(camp.starts_at, camp.ends_at)).toEqual([
      "2027-02-12",
      "2027-02-13",
    ]);
  });

  it("keeps a single-day event on its own day", () => {
    expect(
      eventDays("2027-02-12T16:00:00Z", "2027-02-12T18:00:00Z"),
    ).toEqual(["2027-02-12"]);
  });

  it("does not spill into the next day when it ends at midnight", () => {
    expect(
      eventDays("2027-02-12T16:00:00Z", "2027-02-12T21:00:00Z"),
    ).toEqual(["2027-02-12"]);
  });

  it("reads the Riyadh day, not the UTC one", () => {
    expect(
      eventDays("2027-02-12T22:30:00Z", "2027-02-12T23:30:00Z"),
    ).toEqual(["2027-02-13"]);
  });

  it("degrades a zero-length range to its start day", () => {
    expect(
      eventDays("2027-02-12T16:00:00Z", "2027-02-12T16:00:00Z"),
    ).toEqual(["2027-02-12"]);
  });

  it("degrades an inverted range to its start day", () => {
    expect(
      eventDays("2027-02-12T18:00:00Z", "2027-02-12T16:00:00Z"),
    ).toEqual(["2027-02-12"]);
  });

  it("crosses a month boundary", () => {
    expect(
      eventDays("2027-02-27T16:00:00Z", "2027-03-01T14:00:00Z"),
    ).toEqual(["2027-02-27", "2027-02-28", "2027-03-01"]);
  });
});

describe("eventsByDay", () => {
  it("puts a multi-day event in every day it spans", () => {
    const byDay = eventsByDay([camp], week);

    expect(byDay.get("2027-02-11")).toBeUndefined();
    expect(byDay.get("2027-02-12")).toEqual([
      { item: camp, startsHere: true, endsHere: false },
    ]);
    expect(byDay.get("2027-02-13")).toEqual([
      { item: camp, startsHere: false, endsHere: true },
    ]);
    expect(byDay.get("2027-02-14")).toBeUndefined();
  });

  it("shows an event that started earlier from the first visible day", () => {
    const byDay = eventsByDay([camp], ["2027-02-13", "2027-02-14"]);

    expect(byDay.get("2027-02-13")).toEqual([
      { item: camp, startsHere: false, endsHere: true },
    ]);
  });

  it("shows an event that ends later up to the last visible day", () => {
    const byDay = eventsByDay([camp], ["2027-02-10", "2027-02-12"]);

    expect(byDay.get("2027-02-12")).toEqual([
      { item: camp, startsHere: true, endsHere: false },
    ]);
  });

  it("leaves out an event that misses the window", () => {
    const byDay = eventsByDay([camp], ["2027-02-15", "2027-02-16"]);

    expect([...byDay.keys()]).toEqual([]);
  });

  it("has nothing to show for an empty window", () => {
    expect(eventsByDay([camp], []).size).toBe(0);
  });

  it("orders a day by start time and then by id", () => {
    const late = {
      id: "b-late",
      starts_at: "2027-02-12T16:00:00Z",
      ends_at: "2027-02-12T18:00:00Z",
    };
    const early = {
      id: "z-early",
      starts_at: "2027-02-12T06:00:00Z",
      ends_at: "2027-02-12T08:00:00Z",
    };
    const twinA = {
      id: "a-twin",
      starts_at: "2027-02-12T10:00:00Z",
      ends_at: "2027-02-12T12:00:00Z",
    };
    const twinB = {
      id: "b-twin",
      starts_at: "2027-02-12T10:00:00Z",
      ends_at: "2027-02-12T12:00:00Z",
    };

    const byDay = eventsByDay([late, twinB, early, twinA], week);

    expect(byDay.get("2027-02-12")?.map((entry) => entry.item.id)).toEqual([
      "z-early",
      "a-twin",
      "b-twin",
      "b-late",
    ]);
  });
});

describe("listDay", () => {
  it("lists an event that already started under today", () => {
    expect(listDay("2027-02-11T06:00:00Z", "2027-02-13")).toBe("2027-02-13");
  });

  it("keeps a future event under its own day", () => {
    expect(listDay("2027-02-20T06:00:00Z", "2027-02-13")).toBe("2027-02-20");
  });
});

describe("groupByDay", () => {
  it("groups an ongoing event under the day it is listed on", () => {
    const groups = groupByDay([camp], undefined, (item) =>
      listDay(item.starts_at, "2027-02-13"),
    );

    expect(groups).toEqual([{ key: "2027-02-13", items: [camp] }]);
  });
});
