/**
 * Practice plans: the four blocks a session is built from, the order of drills
 * inside them and the time the whole session takes.
 *
 * The builder, the plan page and the event screen all read a plan through these
 * helpers, so the total shown in the editor is the total shown on the calendar.
 */

export const PLAN_BLOCKS = ["warm_up", "technical", "game", "cool_down"] as const;
export type PlanBlock = (typeof PLAN_BLOCKS)[number];

export const DRILL_SKILLS = [
  "serve",
  "reception",
  "setting",
  "attack",
  "block",
  "defense",
  "team_play",
] as const;
export type DrillSkill = (typeof DRILL_SKILLS)[number];

export const DRILL_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type DrillLevel = (typeof DRILL_LEVELS)[number];

export const DURATION_BUCKETS = ["short", "medium", "long"] as const;
export type DurationBucket = (typeof DURATION_BUCKETS)[number];

/** A drill placed in a plan: the same drill can appear twice with different times. */
export type PlannedItem = {
  id: string;
  block: PlanBlock;
  sortOrder: number;
  durationMin: number;
};

const bySortOrder = (a: PlannedItem, b: PlannedItem) =>
  a.sortOrder - b.sortOrder || a.id.localeCompare(b.id);

/** The session length: every drill's minutes, in every block. */
export function planTotalMinutes(
  items: readonly { durationMin: number }[],
): number {
  return items.reduce((total, item) => total + item.durationMin, 0);
}

export type BlockGroup<T extends PlannedItem> = {
  block: PlanBlock;
  items: T[];
  minutes: number;
};

/** The plan split into blocks, in session order, with empty blocks left out. */
export function groupPlanItems<T extends PlannedItem>(
  items: readonly T[],
): BlockGroup<T>[] {
  const groups: BlockGroup<T>[] = [];

  for (const block of PLAN_BLOCKS) {
    const blockItems = items
      .filter((item) => item.block === block)
      .sort(bySortOrder);

    if (blockItems.length > 0) {
      groups.push({
        block,
        items: blockItems,
        minutes: planTotalMinutes(blockItems),
      });
    }
  }

  return groups;
}

/** Where a drill added to this block goes: after the last one already there. */
export function nextSortOrder(
  items: readonly PlannedItem[],
  block: PlanBlock,
): number {
  const inBlock = items.filter((item) => item.block === block);

  if (inBlock.length === 0) return 0;

  return Math.max(...inBlock.map((item) => item.sortOrder)) + 1;
}

/**
 * Swaps a drill with its neighbour in the same block. Blocks keep their own
 * order, so a drill never leaves the block it was put in.
 */
export function movePlanItem<T extends PlannedItem>(
  items: readonly T[],
  id: string,
  direction: "up" | "down",
): T[] {
  const target = items.find((item) => item.id === id);

  if (!target) return [...items];

  const siblings = items
    .filter((item) => item.block === target.block)
    .sort(bySortOrder);
  const index = siblings.findIndex((item) => item.id === id);
  const neighbour = siblings[direction === "up" ? index - 1 : index + 1];

  if (!neighbour) return [...items];

  return items.map((item) => {
    if (item.id === target.id) return { ...item, sortOrder: neighbour.sortOrder };
    if (item.id === neighbour.id) return { ...item, sortOrder: target.sortOrder };

    return item;
  });
}

/** Short is up to 15 minutes, medium up to 30, long beyond that. */
export function durationBucket(minutes: number): DurationBucket {
  if (minutes <= 15) return "short";
  if (minutes <= 30) return "medium";

  return "long";
}

export type FilterableDrill = {
  name: string;
  description: string;
  skillFocus: DrillSkill;
  level: DrillLevel;
  durationMin: number;
};

export type DrillFilter = {
  query?: string | null;
  skill?: DrillSkill | null;
  level?: DrillLevel | null;
  duration?: DurationBucket | null;
};

/** Search by name or description, then narrow by skill, level and duration. */
export function filterDrills<T extends FilterableDrill>(
  drills: readonly T[],
  filter: DrillFilter,
): T[] {
  const query = filter.query?.trim().toLowerCase() ?? "";

  return drills.filter((drill) => {
    if (
      query.length > 0 &&
      !drill.name.toLowerCase().includes(query) &&
      !drill.description.toLowerCase().includes(query)
    ) {
      return false;
    }

    if (filter.skill && drill.skillFocus !== filter.skill) return false;
    if (filter.level && drill.level !== filter.level) return false;
    if (filter.duration && durationBucket(drill.durationMin) !== filter.duration) {
      return false;
    }

    return true;
  });
}
