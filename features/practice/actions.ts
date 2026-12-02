"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import {
  movePlanItem,
  nextSortOrder,
  type PlannedItem,
  type PlanBlock,
} from "./plan";
import {
  attendanceSchema,
  drillSchema,
  planItemDurationSchema,
  planItemMoveSchema,
  planItemSchema,
  planSchema,
} from "./schemas";

export type PracticeActionState = {
  error:
    | "forbidden"
    | "invalidInput"
    | "notFound"
    | "duplicateName"
    | "notPractice"
    | "failed"
    | null;
  done: boolean;
  field?: string | null;
  /** The row the action created, so the form can open it. */
  id?: string | null;
};

const FAILED: PracticeActionState = { error: "failed", done: false };

function codeToError(code?: string): PracticeActionState["error"] {
  switch (code) {
    case "42501":
      return "forbidden";
    case "23505":
      return "duplicateName";
    case "23514":
    case "23503":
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

function invalidField(issues: { path: PropertyKey[] }[]): PracticeActionState {
  return {
    error: "invalidInput",
    done: false,
    field: issues[0]?.path.join(".") ?? null,
  };
}

export async function saveDrill(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = drillSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    skillFocus: formData.get("skillFocus"),
    level: formData.get("level"),
    durationMin: formData.get("durationMin"),
    minPlayers: formData.get("minPlayers"),
    equipment: formData.get("equipment") ?? "",
    mediaUrl: formData.get("mediaUrl") ?? "",
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const record = {
    name: parsed.data.name,
    description: parsed.data.description,
    skill_focus: parsed.data.skillFocus,
    level: parsed.data.level,
    duration_min: parsed.data.durationMin,
    min_players: parsed.data.minPlayers,
    equipment: parsed.data.equipment,
    media_url: parsed.data.mediaUrl === "" ? null : parsed.data.mediaUrl,
  };

  const id = text(formData, "id");
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("drills").update(record).eq("id", id).select("id")
    : await supabase
        .from("drills")
        .insert({ ...record, created_by: userId })
        .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true, id: data[0]!.id };
}

export async function deleteDrill(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "id");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("drills")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true };
}

export async function savePlan(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = planSchema.safeParse({
    squadId: formData.get("squadId"),
    name: formData.get("name"),
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const id = text(formData, "id");
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase
        .from("practice_plans")
        .update({ name: parsed.data.name })
        .eq("id", id)
        .select("id")
    : await supabase
        .from("practice_plans")
        .insert({
          squad_id: parsed.data.squadId,
          name: parsed.data.name,
          created_by: userId,
        })
        .select("id");

  if (error) {
    return {
      ...FAILED,
      error: codeToError(error.code),
      field: error.code === "23505" ? "name" : null,
    };
  }
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true, id: data[0]!.id };
}

export async function deletePlan(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "id");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_plans")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");
  revalidatePath(`/${locale}/schedule`, "layout");

  return { error: null, done: true };
}

export async function addPlanItem(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = planItemSchema.safeParse({
    planId: formData.get("planId"),
    drillId: formData.get("drillId"),
    block: formData.get("block"),
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const supabase = await createClient();
  const [{ data: drill }, { data: rows }] = await Promise.all([
    supabase
      .from("drills")
      .select("duration_min")
      .eq("id", parsed.data.drillId)
      .maybeSingle(),
    supabase
      .from("practice_plan_items")
      .select("id, block, sort_order, duration_min")
      .eq("plan_id", parsed.data.planId),
  ]);

  if (!drill) return { error: "notFound", done: false };

  const planned: PlannedItem[] = (rows ?? []).map((row) => ({
    id: row.id,
    block: row.block as PlanBlock,
    sortOrder: row.sort_order,
    durationMin: row.duration_min,
  }));

  const { error } = await supabase.from("practice_plan_items").insert({
    plan_id: parsed.data.planId,
    drill_id: parsed.data.drillId,
    block: parsed.data.block,
    sort_order: nextSortOrder(planned, parsed.data.block),
    duration_min: drill.duration_min,
  });

  if (error) return { ...FAILED, error: codeToError(error.code) };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true };
}

export async function removePlanItem(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const id = text(formData, "itemId");
  if (!id) return { error: "invalidInput", done: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_plan_items")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true };
}

export async function movePlanItemAction(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = planItemMoveSchema.safeParse({
    itemId: formData.get("itemId"),
    direction: formData.get("direction"),
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("practice_plan_items")
    .select("plan_id")
    .eq("id", parsed.data.itemId)
    .maybeSingle();

  if (!item) return { error: "notFound", done: false };

  const { data: rows, error } = await supabase
    .from("practice_plan_items")
    .select("id, block, sort_order, duration_min")
    .eq("plan_id", item.plan_id);

  if (error) return { ...FAILED, error: codeToError(error.code) };

  const planned: PlannedItem[] = (rows ?? []).map((row) => ({
    id: row.id,
    block: row.block as PlanBlock,
    sortOrder: row.sort_order,
    durationMin: row.duration_min,
  }));
  const moved = movePlanItem(planned, parsed.data.itemId, parsed.data.direction);
  const before = new Map(planned.map((entry) => [entry.id, entry.sortOrder]));
  const changed = moved.filter((entry) => before.get(entry.id) !== entry.sortOrder);

  for (const entry of changed) {
    const { error: updateError } = await supabase
      .from("practice_plan_items")
      .update({ sort_order: entry.sortOrder })
      .eq("id", entry.id);

    if (updateError) return { ...FAILED, error: codeToError(updateError.code) };
  }

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true };
}

export async function setPlanItemDuration(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const parsed = planItemDurationSchema.safeParse({
    itemId: formData.get("itemId"),
    durationMin: formData.get("durationMin"),
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_plan_items")
    .update({ duration_min: parsed.data.durationMin })
    .eq("id", parsed.data.itemId)
    .select("id");

  if (error) return { ...FAILED, error: codeToError(error.code) };
  if (!data || data.length === 0) return { error: "notFound", done: false };

  revalidatePath(`/${locale}/practice`, "layout");

  return { error: null, done: true };
}

/** The practice-date roster is written in one go, one row per player. */
export async function saveAttendance(
  locale: string,
  _previous: PracticeActionState,
  formData: FormData,
): Promise<PracticeActionState> {
  const userId = await signedInUserId();
  if (!userId) return { error: "forbidden", done: false };

  const statuses = [...formData.entries()]
    .filter(([name]) => name.startsWith("status."))
    .map(([name, value]) => ({
      playerId: name.slice("status.".length),
      status: String(value),
    }));

  const parsed = attendanceSchema.safeParse({
    eventId: formData.get("eventId"),
    statuses,
  });

  if (!parsed.success) return invalidField(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.from("attendance").upsert(
    parsed.data.statuses.map((entry) => ({
      event_id: parsed.data.eventId,
      player_id: entry.playerId,
      status: entry.status,
      recorded_by: userId,
    })),
    { onConflict: "event_id,player_id" },
  );

  if (error) {
    return {
      ...FAILED,
      error: error.code === "23514" ? "notPractice" : codeToError(error.code),
    };
  }

  revalidatePath(`/${locale}/schedule`, "layout");

  return { error: null, done: true };
}
