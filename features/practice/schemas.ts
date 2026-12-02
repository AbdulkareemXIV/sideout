import { z } from "zod";

import { DRILL_LEVELS, DRILL_SKILLS, PLAN_BLOCKS } from "./plan";

export const drillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(1000),
  skillFocus: z.enum(DRILL_SKILLS),
  level: z.enum(DRILL_LEVELS),
  durationMin: z.coerce.number().int().min(1).max(240),
  minPlayers: z.coerce.number().int().min(1).max(30),
  equipment: z.string().trim().max(300),
  mediaUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === "" || /^https?:\/\/\S+$/.test(value),
      "mediaUrl",
    ),
});

export const planSchema = z.object({
  squadId: z.uuid(),
  name: z.string().trim().min(1).max(80),
});

export const planItemSchema = z.object({
  planId: z.uuid(),
  drillId: z.uuid(),
  block: z.enum(PLAN_BLOCKS),
});

export const planItemMoveSchema = z.object({
  itemId: z.uuid(),
  direction: z.enum(["up", "down"]),
});

export const planItemDurationSchema = z.object({
  itemId: z.uuid(),
  durationMin: z.coerce.number().int().min(1).max(240),
});

export const attendanceStatuses = [
  "present",
  "late",
  "excused",
  "unexcused",
] as const;

export const attendanceSchema = z.object({
  eventId: z.uuid(),
  statuses: z
    .array(
      z.object({
        playerId: z.uuid(),
        status: z.enum(attendanceStatuses),
      }),
    )
    .min(1),
});
