/**
 * Calendar arithmetic for the schedule screens.
 *
 * The academy runs on Riyadh time, which has no daylight saving, so every
 * wall-clock time converts to an instant with a fixed +03:00 offset. Days are
 * plain "YYYY-MM-DD" keys in that zone; nothing here depends on the server's
 * own time zone.
 */

export const ACADEMY_TIME_ZONE = "Asia/Riyadh";

const OFFSET = "+03:00";
const DAY_MS = 86_400_000;
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** The Riyadh calendar day an instant falls on. */
export function dayKey(
  instant: Date | string,
  timeZone = ACADEMY_TIME_ZONE,
): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Turns a `datetime-local` value ("2027-01-10T16:00") into an instant. */
export function riyadhInstant(localDateTime: string): Date | null {
  const match = LOCAL_DATE_TIME.exec(localDateTime.trim());

  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(
    `${year}-${month}-${day}T${hour}:${minute}:${second ?? "00"}${OFFSET}`,
  );

  return Number.isNaN(date.getTime()) ? null : date;
}

/** The local form value a stored instant edits as. */
export function localDateTimeValue(instant: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ACADEMY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(instant))
    .replace(", ", "T");
}

function keyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseKey(key: string): Date {
  return new Date(`${key}T00:00:00Z`);
}

export function shiftKey(key: string, days: number): string {
  return keyOf(new Date(parseKey(key).getTime() + days * DAY_MS));
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  delta: number,
): { year: number; monthIndex: number } {
  const date = new Date(Date.UTC(year, monthIndex + delta, 1));

  return { year: date.getUTCFullYear(), monthIndex: date.getUTCMonth() };
}

/**
 * Whole weeks covering the month, so the grid is rectangular. Weeks start on
 * Sunday: the Saudi working week begins then.
 */
export function monthGrid(
  year: number,
  monthIndex: number,
  weekStartsOn = 0,
): string[] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const offset = (first.getUTCDay() - weekStartsOn + 7) % 7;
  const start = first.getTime() - offset * DAY_MS;
  const weeks = Math.ceil((offset + daysInMonth(year, monthIndex)) / 7);
  const cells: string[] = [];

  for (let index = 0; index < weeks * 7; index += 1) {
    cells.push(keyOf(new Date(start + index * DAY_MS)));
  }

  return cells;
}

export function weekDays(anchorKey: string, weekStartsOn = 0): string[] {
  const day = parseKey(anchorKey);
  const offset = (day.getUTCDay() - weekStartsOn + 7) % 7;
  const start = day.getTime() - offset * DAY_MS;

  return Array.from({ length: 7 }, (_, index) =>
    keyOf(new Date(start + index * DAY_MS)),
  );
}

/** The instant range covering the given days, for a query filter. */
export function rangeInstants(days: string[]): { from: Date; to: Date } {
  if (days.length === 0) {
    const today = keyOf(new Date());
    return rangeInstants([today]);
  }

  const first = days[0];
  const last = days[days.length - 1];

  return {
    from: new Date(`${first}T00:00:00${OFFSET}`),
    to: new Date(new Date(`${last}T00:00:00${OFFSET}`).getTime() + DAY_MS - 1),
  };
}

/**
 * The day a list row belongs under: an event already running is listed from today
 * on, so it does not disappear once its start day has passed.
 */
export function listDay(startsAt: string, today: string): string {
  const first = dayKey(startsAt);

  return first < today ? today : first;
}

/** Groups events by the Riyadh day they start on, in time order. */
export function groupByDay<T extends { starts_at: string }>(
  items: T[],
  timeZone = ACADEMY_TIME_ZONE,
  dayOf: (item: T) => string = (item) => dayKey(item.starts_at, timeZone),
): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();

  for (const item of [...items].sort((a, b) =>
    a.starts_at.localeCompare(b.starts_at),
  )) {
    const key = dayOf(item);
    const bucket = groups.get(key);

    if (bucket) {
      bucket.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, group]) => ({ key, items: group }));
}

/**
 * Every Riyadh day an event runs on, inclusive. The range is half-open on the end:
 * an event that finishes at midnight stops on the day before, like the court
 * exclusion constraint. A zero-length or inverted range falls back to its start day.
 */
export function eventDays(
  startsAt: string,
  endsAt: string,
  timeZone = ACADEMY_TIME_ZONE,
): string[] {
  const first = dayKey(startsAt, timeZone);
  const end = new Date(endsAt);
  const endDay = dayKey(end, timeZone);
  const last =
    dayKey(new Date(end.getTime() - 1), timeZone) === endDay
      ? endDay
      : shiftKey(endDay, -1);
  const stop = last < first ? first : last;
  const keys: string[] = [];

  for (let key = first; key <= stop; key = shiftKey(key, 1)) {
    keys.push(key);
  }

  return keys;
}

export type DayEvent<T> = { item: T; startsHere: boolean; endsHere: boolean };

/**
 * Places every event on each visible day it covers, so a two-day camp shows on both
 * days. Days with nothing on them are left out of the map.
 */
export function eventsByDay<T extends { starts_at: string; ends_at: string }>(
  items: T[],
  days: string[],
  timeZone = ACADEMY_TIME_ZONE,
): Map<string, DayEvent<T>[]> {
  const visible = new Set(days);
  const byDay = new Map<string, DayEvent<T>[]>();
  const idOf = (item: T) => String((item as { id?: string }).id ?? "");

  for (const item of items) {
    const span = eventDays(item.starts_at, item.ends_at, timeZone);
    const first = span[0]!;
    const last = span[span.length - 1]!;

    for (const key of span) {
      if (!visible.has(key)) continue;

      const entry: DayEvent<T> = {
        item,
        startsHere: key === first,
        endsHere: key === last,
      };
      const bucket = byDay.get(key);

      if (bucket) {
        bucket.push(entry);
      } else {
        byDay.set(key, [entry]);
      }
    }
  }

  for (const bucket of byDay.values()) {
    bucket.sort(
      (a, b) =>
        a.item.starts_at.localeCompare(b.item.starts_at) ||
        idOf(a.item).localeCompare(idOf(b.item)),
    );
  }

  return byDay;
}
