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
  deleteDrill,
  saveDrill,
  type PracticeActionState,
} from "@/features/practice/actions";
import { DRILL_LEVELS, DRILL_SKILLS } from "@/features/practice/plan";
import { useRouter } from "@/lib/i18n/navigation";

const idle: PracticeActionState = { error: null, done: false };

const selectClassName =
  "border-input bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs";

export type DrillValue = {
  id: string;
  name: string;
  description: string;
  skillFocus: string;
  level: string;
  durationMin: number;
  minPlayers: number;
  equipment: string;
  mediaUrl: string | null;
};

export function DrillForm({ drill }: { drill?: DrillValue }) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    saveDrill.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t(drill ? "updated" : "created"));
      router.push("/practice");
    }
  }, [state, t, router, drill]);

  const error = state.error ? t(state.error) : null;
  const fieldError = (name: string) => (state.field === name ? error : null);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      {drill ? <input type="hidden" name="id" value={drill.id} /> : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">
          {t("name")} <RequiredMark label={t("required")} />
        </Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={80}
          defaultValue={drill?.name}
          aria-describedby={state.field === "name" ? "name-error" : undefined}
        />
        <FieldError id="name-error" message={fieldError("name")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="skillFocus">
            {t("skill")} <RequiredMark label={t("required")} />
          </Label>
          <select
            id="skillFocus"
            name="skillFocus"
            className={selectClassName}
            defaultValue={drill?.skillFocus ?? "serve"}
          >
            {DRILL_SKILLS.map((skill) => (
              <option key={skill} value={skill}>
                {t(`skills.${skill}`)}
              </option>
            ))}
          </select>
          <FieldError
            id="skillFocus-error"
            message={fieldError("skillFocus")}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="level">
            {t("level")} <RequiredMark label={t("required")} />
          </Label>
          <select
            id="level"
            name="level"
            className={selectClassName}
            defaultValue={drill?.level ?? "beginner"}
          >
            {DRILL_LEVELS.map((level) => (
              <option key={level} value={level}>
                {t(`levels.${level}`)}
              </option>
            ))}
          </select>
          <FieldError id="level-error" message={fieldError("level")} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="durationMin">
            {t("duration")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id="durationMin"
            name="durationMin"
            type="number"
            min={1}
            max={240}
            required
            defaultValue={drill?.durationMin ?? 10}
            aria-describedby={
              state.field === "durationMin" ? "durationMin-error" : undefined
            }
          />
          <FieldError
            id="durationMin-error"
            message={fieldError("durationMin")}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="minPlayers">
            {t("minPlayers")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id="minPlayers"
            name="minPlayers"
            type="number"
            min={1}
            max={30}
            required
            defaultValue={drill?.minPlayers ?? 1}
            aria-describedby={
              state.field === "minPlayers" ? "minPlayers-error" : undefined
            }
          />
          <FieldError
            id="minPlayers-error"
            message={fieldError("minPlayers")}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="equipment">{t("equipment")}</Label>
          <Input
            id="equipment"
            name="equipment"
            maxLength={300}
            defaultValue={drill?.equipment}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="mediaUrl">{t("mediaUrl")}</Label>
          <Input
            id="mediaUrl"
            name="mediaUrl"
            type="url"
            maxLength={500}
            placeholder="https://"
            defaultValue={drill?.mediaUrl ?? ""}
            aria-describedby={
              state.field === "mediaUrl" ? "mediaUrl-error" : "mediaUrl-hint"
            }
          />
          <p id="mediaUrl-hint" className="text-xs text-muted-foreground">
            {t("mediaUrlHint")}
          </p>
          <FieldError id="mediaUrl-error" message={fieldError("mediaUrl")} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">{t("description")}</Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          maxLength={1000}
          defaultValue={drill?.description}
        />
      </div>

      {error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}

export function DeleteDrillButton({ id }: { id: string }) {
  const t = useTranslations("Practice");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteDrill.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("deleted"));
      router.push("/practice");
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
