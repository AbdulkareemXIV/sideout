import { z } from "zod";

export const eventTypes = ["practice", "match", "tournament", "other"] as const;

export const eventSchema = z.object({
  squadId: z.uuid(),
  type: z.enum(eventTypes),
  courtId: z.uuid().nullable(),
  practicePlanId: z.uuid().nullable(),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
});

export const announcementSchema = z.object({
  squadId: z.uuid().nullable(),
  body: z.string().trim().min(1).max(2000),
  pinned: z.boolean(),
});

export const courtSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
