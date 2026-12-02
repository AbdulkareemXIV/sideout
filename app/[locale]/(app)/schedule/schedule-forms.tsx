"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError, RequiredMark } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteAnnouncement,
  deleteEvent,
  saveAnnouncement,
  saveEvent,
  type ScheduleActionState,
} from "@/features/schedule/actions";
import { eventTypes } from "@/features/schedule/schemas";
import { useRouter } from "@/lib/i18n/navigation";

const idle: ScheduleActionState = { error: null, done: false };

const selectClassName =
  "border-input bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs";
type Option = { id: string; name: string };

type PlanOption = { id: string; name: string; squadId: string };

type EventValue = {
  id: string;
  squadId: string;
  type: (typeof eventTypes)[number];
  courtId: string | null;
  practicePlanId: string | null;
  startsAt: string;
  endsAt: string;
};

export function EventForm({
  squads,
  courts,
  plans,
  event,
  defaults,
}: {
  squads: Option[];
  courts: Option[];
  plans: PlanOption[];
  event?: EventValue;
  defaults: { startsAt: string; endsAt: string };
}) {
  const t = useTranslations("Schedule");
  const locale = useLocale();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    saveEvent.bind(null, locale),
    idle,
  );
  const [squadId, setSquadId] = useState(event?.squadId ?? squads[0]?.id ?? "");
  const [type, setType] = useState<(typeof eventTypes)[number]>(
    event?.type ?? "practice",
  );
  const [planId, setPlanId] = useState(event?.practicePlanId ?? "");
  const squadPlans = plans.filter((plan) => plan.squadId === squadId);
  const selectedPlan = squadPlans.some((plan) => plan.id === planId)
    ? planId
    : "";

  useEffect(() => {
    if (state.done) {
      toast.success(t(event ? "updated" : "created"));
      router.push("/schedule");
    }
  }, [state, t, router, event]);

  const error = state.error ? t(state.error) : null;
  const fieldError = (name: string) => (state.field === name ? error : null);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      {event ? <input type="hidden" name="id" value={event.id} /> : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="squadId">
          {t("squad")} <RequiredMark label={t("required")} />
        </Label>
        <select
          id="squadId"
          name="squadId"
          className={selectClassName}
          value={squadId}
          onChange={(change) => {
            setSquadId(change.target.value);
            setPlanId("");
          }}
          required
        >
          {squads.map((squad) => (
            <option key={squad.id} value={squad.id}>
              {squad.name}
            </option>
          ))}
        </select>
        <FieldError id="squadId-error" message={fieldError("squadId")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="type">
            {t("type")} <RequiredMark label={t("required")} />
          </Label>
          <select
            id="type"
            name="type"
            className={selectClassName}
            value={type}
            onChange={(change) =>
              setType(change.target.value as (typeof eventTypes)[number])
            }
          >
            {eventTypes.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
          <FieldError id="type-error" message={fieldError("type")} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="courtId">{t("court")}</Label>
          <select
            id="courtId"
            name="courtId"
            className={selectClassName}
            defaultValue={event?.courtId ?? ""}
            aria-describedby={
              state.field === "courtId" ? "courtId-error" : undefined
            }
          >
            <option value="">{t("noCourt")}</option>
            {courts.map((court) => (
              <option key={court.id} value={court.id}>
                {court.name}
              </option>
            ))}
          </select>
          <FieldError id="courtId-error" message={fieldError("courtId")} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="startsAt">
            {t("startsAt")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id="startsAt"
            name="startsAt"
            type="datetime-local"
            required
            defaultValue={event?.startsAt ?? defaults.startsAt}
            aria-describedby={
              state.field === "startsAt" ? "startsAt-error" : undefined
            }
          />
          <FieldError id="startsAt-error" message={fieldError("startsAt")} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="endsAt">
            {t("endsAt")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id="endsAt"
            name="endsAt"
            type="datetime-local"
            required
            defaultValue={event?.endsAt ?? defaults.endsAt}
            aria-describedby={
              state.field === "endsAt" ? "endsAt-error" : undefined
            }
          />
          <FieldError id="endsAt-error" message={fieldError("endsAt")} />
        </div>
      </div>

      {type === "practice" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="practicePlanId">{t("plan")}</Label>
          <select
            id="practicePlanId"
            name="practicePlanId"
            className={selectClassName}
            value={selectedPlan}
            onChange={(change) => setPlanId(change.target.value)}
            aria-describedby="practicePlanId-hint"
          >
            <option value="">{t("noPlan")}</option>
            {squadPlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name}
              </option>
            ))}
          </select>
          <p id="practicePlanId-hint" className="text-xs text-muted-foreground">
            {squadPlans.length === 0 ? t("noPlansForSquad") : t("planHint")}
          </p>
          <FieldError
            id="practicePlanId-error"
            message={fieldError("practicePlanId")}
          />
        </div>
      ) : null}

      {state.error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={pending || squads.length === 0}>
          {pending ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}

export function DeleteEventButton({ id }: { id: string }) {
  const t = useTranslations("Schedule");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteEvent.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("deleted"));
      router.push("/schedule");
    }
  }, [state, t, router]);

  useEffect(() => {
    if (state.error) {
      toast.error(t(state.error));
    }
  }, [state, t]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t("delete")}
      </Button>
      <form ref={formRef} action={formAction} className="hidden">
        <input type="hidden" name="id" value={id} />
      </form>
      <ConfirmDialog
        open={open}
        title={t("deleteTitle")}
        description={t("deleteConfirm")}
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

export function AnnouncementForm({
  squads,
  allowAcademyWide,
}: {
  squads: Option[];
  allowAcademyWide: boolean;
}) {
  const t = useTranslations("Schedule");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    saveAnnouncement.bind(null, locale),
    idle,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.done) {
      toast.success(t("announcementPosted"));
      formRef.current?.reset();
    }
  }, [state, t]);

  const error = state.error ? t(state.error) : null;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="announcement-body">
          {t("announcement")} <RequiredMark label={t("required")} />
        </Label>
        <Textarea
          id="announcement-body"
          name="body"
          rows={3}
          required
          maxLength={2000}
          placeholder={t("announcementPlaceholder")}
          aria-describedby={
            state.field === "body" ? "announcement-body-error" : undefined
          }
        />
        <FieldError
          id="announcement-body-error"
          message={state.field === "body" ? error : null}
        />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="announcement-squad">{t("audience")}</Label>
          <select
            id="announcement-squad"
            name="squadId"
            className={selectClassName}
          >
            {allowAcademyWide ? (
              <option value="">{t("everyone")}</option>
            ) : null}
            {squads.map((squad) => (
              <option key={squad.id} value={squad.id}>
                {squad.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex min-h-9 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="pinned"
            className="size-4 accent-primary"
          />
          {t("pin")}
        </label>

        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t("posting") : t("post")}
        </Button>
      </div>

      {error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function DeleteAnnouncementButton({ id }: { id: string }) {
  const t = useTranslations("Schedule");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteAnnouncement.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("announcementDeleted"));
    }
  }, [state, t]);

  useEffect(() => {
    if (state.error) {
      toast.error(t(state.error));
    }
  }, [state, t]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t("delete")}
      </Button>
      <form ref={formRef} action={formAction} className="hidden">
        <input type="hidden" name="id" value={id} />
      </form>
      <ConfirmDialog
        open={open}
        title={t("deleteAnnouncementTitle")}
        description={t("deleteAnnouncementConfirm")}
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
