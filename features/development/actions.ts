"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import {
  noteSchema,
  ratingSessionSchema,
  rubricCategorySchema,
  scoreSchema,
} from "./schemas";

export type DevelopmentActionState = {
  error:
    | "forbidden"
    | "invalidInput"
    | "incomplete"
    | "failed"
    | "notFound"
    | null;
  done: boolean;
  field?: string | null;
};

const FAILED: DevelopmentActionState = { error: "failed", done: false };

const codeToError = (code?: string) =>
  code === "42501" ? "forbidden" : "failed";

async function signedInUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id ?? null;
}

function levels(formData: FormData): Record<string, string> {
  const entries: [string, string][] = [];

  for (const level of ["1", "5", "10"]) {
    const value = String(formData.get(`level${level}`) ?? "").trim();
    if (value) entries.push([level, value]);
  }

  return Object.fromEntries(entries);
}

/**
 * Records one rating session: the coach scores the player on every rubric
 * category on one date. A session without a score for each category is refused,
 * so two sessions are always comparable.
 */
export async function saveRatingSession(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = ratingSessionSchema.safeParse({
    playerId: formData.get("playerId"),
    ratedOn: formData.get("ratedOn"),
  });

  if (!parsed.success) {
    return {
      error: "invalidInput",
      done: false,
      field: parsed.error.issues[0]?.path.join(".") ?? null,
    };
  }

  const categoryIds = formData
    .getAll("categoryId")
    .map((value) => String(value));

  if (categoryIds.length === 0) {
    return { error: "invalidInput", done: false, field: "categories" };
  }

  const scores: { category_id: string; score: number }[] = [];

  for (const categoryId of categoryIds) {
    const score = scoreSchema.safeParse(formData.get(`score_${categoryId}`));

    if (!score.success) {
      return { error: "incomplete", done: false, field: categoryId };
    }

    scores.push({ category_id: categoryId, score: score.data });
  }

  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("rating_sessions")
    .insert({
      player_id: parsed.data.playerId,
      coach_id: userId,
      rated_on: parsed.data.ratedOn,
    })
    .select("id")
    .single();

  if (error || !session) {
    return { ...FAILED, error: codeToError(error?.code) };
  }

  const { error: ratingsError } = await supabase.from("ratings").insert(
    scores.map((entry) => ({ ...entry, session_id: session.id })),
  );

  if (ratingsError) {
    await supabase.from("rating_sessions").delete().eq("id", session.id);
    return { ...FAILED, error: codeToError(ratingsError.code) };
  }

  revalidatePath(`/${locale}/players/${parsed.data.playerId}`);

  return { error: null, done: true };
}

export async function deleteRatingSession(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const sessionId = String(formData.get("sessionId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");

  if (!sessionId || !playerId) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rating_sessions")
    .delete()
    .eq("id", sessionId)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/players/${playerId}`);

  return { error: null, done: true };
}

export async function addNote(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = noteSchema.safeParse({
    playerId: formData.get("playerId"),
    visibility: formData.get("visibility"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return {
      error: "invalidInput",
      done: false,
      field: parsed.error.issues[0]?.path.join(".") ?? null,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("notes").insert({
    player_id: parsed.data.playerId,
    author_id: userId,
    visibility: parsed.data.visibility,
    body: parsed.data.body,
  });

  if (error) return { ...FAILED, error: codeToError(error.code) };

  revalidatePath(`/${locale}/players/${parsed.data.playerId}`);

  return { error: null, done: true };
}

export async function deleteNote(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const noteId = String(formData.get("noteId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");

  if (!noteId || !playerId) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", noteId)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/players/${playerId}`);

  return { error: null, done: true };
}

export async function saveRubricCategory(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = rubricCategorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    level1: formData.get("level1") ?? "",
    level5: formData.get("level5") ?? "",
    level10: formData.get("level10") ?? "",
    sortOrder: formData.get("sortOrder") ?? 0,
  });

  if (!parsed.success) {
    return {
      error: "invalidInput",
      done: false,
      field: parsed.error.issues[0]?.path.join(".") ?? null,
    };
  }

  const id = String(formData.get("id") ?? "");
  const record = {
    name: parsed.data.name,
    description: parsed.data.description,
    level_descriptions: levels(formData),
    sort_order: parsed.data.sortOrder,
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("rubric_categories").update(record).eq("id", id)
    : await supabase.from("rubric_categories").insert(record);

  if (error) {
    return {
      ...FAILED,
      error:
        error.code === "42501"
          ? "forbidden"
          : error.code === "23505"
            ? "invalidInput"
            : "failed",
      field: error.code === "23505" ? "name" : null,
    };
  }

  revalidatePath(`/${locale}/academy/rubric`);

  return { error: null, done: true };
}

export async function deleteRubricCategory(
  locale: string,
  _previous: DevelopmentActionState,
  formData: FormData,
): Promise<DevelopmentActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rubric_categories")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/academy/rubric`);

  return { error: null, done: true };
}
