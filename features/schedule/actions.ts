"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import { riyadhInstant } from "./calendar";
import { announcementSchema, courtSchema, eventSchema } from "./schemas";

export type ScheduleActionState = {
  error:
    | "forbidden"
    | "invalidInput"
    | "courtTaken"
    | "timeOrder"
    | "planMismatch"
    | "notFound"
    | "failed"
    | null;
  done: boolean;
  field?: string | null;
};

const FAILED: ScheduleActionState = { error: "failed", done: false };

function codeToError(code?: string): ScheduleActionState["error"] {
  switch (code) {
    case "42501":
      return "forbidden";
    case "23P01":
      return "courtTaken";
    case "23503":
      return "planMismatch";
    case "23514":
      return "timeOrder";
    case "23505":
      return "invalidInput";
    default:
      return "failed";
  }
}

async function signedInUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id ?? null;
}

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

/**
 * Books a squad onto the calendar. The database refuses two events on one court
 * at the same time, so the court clash is caught even if the form misses it.
 */
export async function saveEvent(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = eventSchema.safeParse({
    squadId: formData.get("squadId"),
    type: formData.get("type"),
    courtId: text(formData, "courtId") || null,
    practicePlanId: text(formData, "practicePlanId") || null,
    startsAt: text(formData, "startsAt"),
    endsAt: text(formData, "endsAt"),
  });

  if (!parsed.success) {
    return {
      error: "invalidInput",
      done: false,
      field: parsed.error.issues[0]?.path.join(".") ?? null,
    };
  }

  const startsAt = riyadhInstant(parsed.data.startsAt);
  const endsAt = riyadhInstant(parsed.data.endsAt);

  if (!startsAt) {
    return { error: "invalidInput", done: false, field: "startsAt" };
  }

  if (!endsAt) {
    return { error: "invalidInput", done: false, field: "endsAt" };
  }

  if (endsAt.getTime() <= startsAt.getTime()) {
    return { error: "timeOrder", done: false, field: "endsAt" };
  }

  const record = {
    squad_id: parsed.data.squadId,
    type: parsed.data.type,
    court_id: parsed.data.courtId,
    practice_plan_id:
      parsed.data.type === "practice" ? parsed.data.practicePlanId : null,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
  };

  const id = text(formData, "id");
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("events").update(record).eq("id", id)
    : await supabase
        .from("events")
        .insert({ ...record, created_by: userId });

  if (error) {
    return {
      ...FAILED,
      error: codeToError(error.code),
      field:
        error.code === "23P01"
          ? "courtId"
          : error.code === "23503"
            ? "practicePlanId"
            : null,
    };
  }

  revalidatePath(`/${locale}/schedule`);

  return { error: null, done: true };
}

export async function deleteEvent(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "id");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/schedule`);

  return { error: null, done: true };
}

export async function saveAnnouncement(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = announcementSchema.safeParse({
    squadId: text(formData, "squadId") || null,
    body: formData.get("body"),
    pinned: formData.get("pinned") === "on",
  });

  if (!parsed.success) {
    return {
      error: "invalidInput",
      done: false,
      field: parsed.error.issues[0]?.path.join(".") ?? null,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("announcements").insert({
    squad_id: parsed.data.squadId,
    author_id: userId,
    body: parsed.data.body,
    pinned: parsed.data.pinned,
  });

  if (error) return { ...FAILED, error: codeToError(error.code) };

  revalidatePath(`/${locale}/schedule`);

  return { error: null, done: true };
}

export async function deleteAnnouncement(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "id");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/schedule`);

  return { error: null, done: true };
}

export async function saveCourt(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = courtSchema.safeParse({ name: formData.get("name") });

  if (!parsed.success) {
    return { error: "invalidInput", done: false, field: "name" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("courts")
    .insert({ name: parsed.data.name });

  if (error) {
    return {
      ...FAILED,
      error: codeToError(error.code),
      field: error.code === "23505" ? "name" : null,
    };
  }

  revalidatePath(`/${locale}/academy/courts`);

  return { error: null, done: true };
}

export async function deleteCourt(
  locale: string,
  _previous: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "id");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courts")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/academy/courts`);
  revalidatePath(`/${locale}/schedule`);

  return { error: null, done: true };
}
