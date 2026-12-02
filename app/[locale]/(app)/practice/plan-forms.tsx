"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError, RequiredMark } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addPlanItem,
  deletePlan,
  movePlanItemAction,
  removePlanItem,
  savePlan,
  setPlanItemDuration,
  type PracticeActionState,
} from "@/features/practice/actions";
import type { PlanBlock } from "@/features/practice/plan";
import { useRouter } from "@/lib/i18n/navigation";

const idle: PracticeActionState = { error: null, done: false };

const selectClassName =
  "border-input bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs";

type SquadOption = { id: string; name: string };
type DrillOption = { id: string; name: string; duration_min: number };

function useActionError(state: PracticeActionState) {
  const t = useTranslations("Practice");

  useEffect(() => {
    if (state.error) {
      toast.error(t(state.error));
    }
  }, [state, t]);
}

export function PlanForm({ squads }: { squads: SquadOption[] }) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    savePlan.bind(null, locale),
    idle,
  );
  useActionError(state);

  useEffect(() => {
    if (state.done && state.id) {
      toast.success(t("planCreated"));
      formRef.current?.reset();
      router.push(`/practice/plans/${state.id}`);
    }
  }, [state, t, router]);

  const error = state.error ? t(state.error) : null;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="plan-squad">
            {t("squad")} <RequiredMark label={t("required")} />
          </Label>
          <select
            id="plan-squad"
            name="squadId"
            className={selectClassName}
            required
            defaultValue={squads[0]?.id}
          >
            {squads.map((squad) => (
              <option key={squad.id} value={squad.id}>
                {squad.name}
              </option>
            ))}
          </select>
          <FieldError
            id="plan-squad-error"
            message={state.field === "squadId" ? error : null}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="plan-name">
            {t("planName")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id="plan-name"
            name="name"
            required
            maxLength={80}
            placeholder={t("planNamePlaceholder")}
            aria-describedby={
              state.field === "name" ? "plan-name-error" : undefined
            }
          />
          <FieldError
            id="plan-name-error"
            message={state.field === "name" ? error : null}
          />
        </div>
      </div>

      {error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t("creating") : t("createPlan")}
        </Button>
      </div>
    </form>
  );
}

export function RenamePlanForm({
  planId,
  name,
  squadId,
}: {
  planId: string;
  name: string;
  squadId: string;
}) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    savePlan.bind(null, locale),
    idle,
  );
  useActionError(state);

  useEffect(() => {
    if (state.done) {
      toast.success(t("renamed"));
    }
  }, [state, t]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={planId} />
      <input type="hidden" name="squadId" value={squadId} />
      <div className="flex flex-col gap-1">
        <Label htmlFor="rename-plan" className="text-xs">
          {t("planName")}
        </Label>
        <Input
          id="rename-plan"
          name="name"
          defaultValue={name}
          maxLength={80}
          required
          className="w-64"
        />
      </div>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? t("saving") : t("rename")}
      </Button>
      <FieldError
        id="rename-plan-error"
        message={state.field === "name" && state.error ? t(state.error) : null}
      />
    </form>
  );
}

export function AddDrillForm({
  planId,
  block,
  drills,
}: {
  planId: string;
  block: PlanBlock;
  drills: DrillOption[];
}) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    addPlanItem.bind(null, locale),
    idle,
  );
  useActionError(state);

  useEffect(() => {
    if (state.done) {
      toast.success(t("drillAdded"));
      formRef.current?.reset();
    }
  }, [state, t]);

  if (drills.length === 0) {
    return <p className="text-xs text-muted-foreground">{t("noDrills")}</p>;
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap gap-2">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="block" value={block} />
      <label htmlFor={`drill-${block}`} className="sr-only">
        {t("chooseDrill")}
      </label>
      <select
        id={`drill-${block}`}
        name="drillId"
        className={`${selectClassName} max-w-72`}
        required
        defaultValue=""
      >
        <option value="" disabled>
          {t("chooseDrill")}
        </option>
        {drills.map((drill) => (
          <option key={drill.id} value={drill.id}>
            {drill.name} · {t("minutes", { count: drill.duration_min })}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        <Plus aria-hidden="true" className="size-4" />
        {pending ? t("adding") : t("addDrill")}
      </Button>
    </form>
  );
}

export function PlanItemControls({
  itemId,
  durationMin,
  isFirst,
  isLast,
}: {
  itemId: string;
  durationMin: number;
  isFirst: boolean;
  isLast: boolean;
}) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const [moveState, moveAction, moving] = useActionState(
    movePlanItemAction.bind(null, locale),
    idle,
  );
  const [durationState, durationAction, savingDuration] = useActionState(
    setPlanItemDuration.bind(null, locale),
    idle,
  );
  const [removeState, removeAction, removing] = useActionState(
    removePlanItem.bind(null, locale),
    idle,
  );
  useActionError(moveState);
  useActionError(durationState);
  useActionError(removeState);

  useEffect(() => {
    if (durationState.done) {
      toast.success(t("durationSaved"));
    }
  }, [durationState, t]);

  useEffect(() => {
    if (removeState.done) {
      toast.success(t("drillRemoved"));
    }
  }, [removeState, t]);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <form action={moveAction} className="flex items-center gap-1">
        <input type="hidden" name="itemId" value={itemId} />
        <Button
          type="submit"
          name="direction"
          value="up"
          variant="ghost"
          size="icon-sm"
          disabled={isFirst || moving}
          aria-label={t("moveUp")}
          title={t("moveUp")}
        >
          <ArrowUp aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="submit"
          name="direction"
          value="down"
          variant="ghost"
          size="icon-sm"
          disabled={isLast || moving}
          aria-label={t("moveDown")}
          title={t("moveDown")}
        >
          <ArrowDown aria-hidden="true" className="size-4" />
        </Button>
      </form>

      <form action={durationAction} className="flex items-center gap-1">
        <input type="hidden" name="itemId" value={itemId} />
        <label htmlFor={`duration-${itemId}`} className="sr-only">
          {t("itemMinutes")}
        </label>
        <Input
          id={`duration-${itemId}`}
          name="durationMin"
          type="number"
          min={1}
          max={240}
          defaultValue={durationMin}
          className="h-8 w-16"
        />
        <Button type="submit" variant="ghost" size="sm" disabled={savingDuration}>
          {t("saveDuration")}
        </Button>
      </form>

      <form action={removeAction}>
        <input type="hidden" name="itemId" value={itemId} />
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          disabled={removing}
          aria-label={t("remove")}
          title={t("remove")}
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      </form>
    </div>
  );
}

export function DeletePlanButton({ id }: { id: string }) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deletePlan.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("planDeleted"));
      router.push("/practice/plans");
    }
  }, [state, t, router]);

  useActionError(state);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t("deletePlan")}
      </Button>
      <form ref={formRef} action={formAction} className="hidden">
        <input type="hidden" name="id" value={id} />
      </form>
      <ConfirmDialog
        open={open}
        title={t("deletePlanTitle")}
        description={t("deletePlanConfirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        tone="destructive"
        onConfirm={() => {
          setOpen(false);
          formRef.current?.requestSubmit();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
