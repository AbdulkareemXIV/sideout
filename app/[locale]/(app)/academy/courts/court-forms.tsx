"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError, RequiredMark } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deleteCourt,
  saveCourt,
  type ScheduleActionState,
} from "@/features/schedule/actions";

const idle: ScheduleActionState = { error: null, done: false };

export function CourtForm() {
  const t = useTranslations("Courts");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    saveCourt.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("saved"));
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
        <Label htmlFor="court-name">
          {t("name")} <RequiredMark label={t("required")} />
        </Label>
        <div className="flex gap-2">
          <Input
            id="court-name"
            name="name"
            required
            maxLength={60}
            placeholder={t("namePlaceholder")}
            aria-describedby={
              state.field === "name" ? "court-name-error" : undefined
            }
          />
          <Button type="submit" disabled={pending}>
            {pending ? t("saving") : t("add")}
          </Button>
        </div>
        <FieldError
          id="court-name-error"
          message={state.field === "name" ? error : null}
        />
      </div>

      {error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function DeleteCourtButton({ id }: { id: string }) {
  const t = useTranslations("Courts");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteCourt.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("deleted"));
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
