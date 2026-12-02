import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const scoreSchema = z.coerce.number().int().min(1).max(10);

export const ratingSessionSchema = z.object({
  playerId: z.uuid(),
  ratedOn: isoDate,
});

export const noteSchema = z.object({
  playerId: z.uuid(),
  visibility: z.enum(["shared", "private"]),
  body: z.string().trim().min(1).max(2000),
});

const levelDescription = z.string().trim().max(200);

export const rubricCategorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(400),
  level1: levelDescription,
  level5: levelDescription,
  level10: levelDescription,
  sortOrder: z.coerce.number().int().min(0).max(999),
});
