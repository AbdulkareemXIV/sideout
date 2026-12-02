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
  addNote,
  deleteNote,
  deleteRatingSession,
  saveRatingSession,
  type DevelopmentActionState,
} from "@/features/development/actions";

const idle: DevelopmentActionState = { error: null, done: false };

type Category = {
  id: string;
  name: string;
  description: string;
};

export function RatingSessionForm({
  playerId,
  categories,
  today,
}: {
  playerId: string;
  categories: Category[];
  today: string;
}) {
  const t = useTranslations("Development");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    saveRatingSession.bind(null, locale),
    idle,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.done) {
      toast.success(t("sessionSaved"));
      formRef.current?.reset();
    }
  }, [state, t]);

  const error = state.error ? t(state.error) : null;
  const fieldError = (name: string) => (state.field === name ? error : null);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <input type="hidden" name="playerId" value={playerId} />

      <div className="flex flex-col gap-2">
        <Label htmlFor="ratedOn">
          {t("ratedOn")} <RequiredMark label={t("required")} />
        </Label>
        <Input
          id="ratedOn"
          name="ratedOn"
          type="date"
          required
          defaultValue={today}
          className="max-w-48"
        />
        <FieldError id="ratedOn-error" message={fieldError("ratedOn")} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {categories.map((category) => (
          <div key={category.id} className="flex flex-col gap-2">
            <input type="hidden" name="categoryId" value={category.id} />
            <Label htmlFor={`score-${category.id}`}>
              {category.name} <RequiredMark label={t("required")} />
            </Label>
            {category.description ? (
              <p className="text-xs text-muted-foreground">
                {category.description}
              </p>
            ) : null}
            <Input
              id={`score-${category.id}`}
              name={`score_${category.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              step={1}
              required
              className="max-w-24"
              aria-describedby={
                state.field === category.id
                  ? `score-${category.id}-error`
                  : undefined
              }
            />
            <FieldError
              id={`score-${category.id}-error`}
              message={fieldError(category.id)}
            />
          </div>
        ))}
      </div>

      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noRubric")}</p>
      ) : null}

      {state.error === "incomplete" ? (
        <p role="alert" className="text-sm text-destructive">
          {t("incomplete")}
        </p>
      ) : null}

      {state.error && state.error !== "incomplete" ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending || categories.length === 0}>
          {pending ? t("saving") : t("saveSession")}
        </Button>
      </div>
    </form>
  );
}

export function NoteForm({ playerId }: { playerId: string }) {
  const t = useTranslations("Development");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    addNote.bind(null, locale),
    idle,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.done) {
      toast.success(t("noteSaved"));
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
      <input type="hidden" name="playerId" value={playerId} />

      <div className="flex flex-col gap-2">
        <Label htmlFor="note-body">
          {t("noteBody")} <RequiredMark label={t("required")} />
        </Label>
        <Textarea
          id="note-body"
          name="body"
          required
          maxLength={2000}
          placeholder={t("notePlaceholder")}
        />
        <FieldError
          id="note-body-error"
          message={state.field === "body" ? error : null}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="note-visibility">{t("visibility")}</Label>
        <select
          id="note-visibility"
          name="visibility"
          defaultValue="shared"
          className="border-input bg-background h-9 w-full max-w-64 rounded-md border px-3 text-sm shadow-xs"
        >
          <option value="shared">{t("shared")}</option>
          <option value="private">{t("private")}</option>
        </select>
        <p className="text-xs text-muted-foreground">{t("visibilityHint")}</p>
      </div>

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("saveNote")}
        </Button>
      </div>
    </form>
  );
}

export function DeleteSessionButton({
  sessionId,
  playerId,
}: {
  sessionId: string;
  playerId: string;
}) {
  const t = useTranslations("Development");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteRatingSession.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) toast.success(t("sessionDeleted"));
    if (state.error) toast.error(t(state.error));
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
        <input type="hidden" name="sessionId" value={sessionId} />
        <input type="hidden" name="playerId" value={playerId} />
      </form>
      <ConfirmDialog
        open={open}
        title={t("deleteSessionTitle")}
        description={t("deleteSessionConfirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        tone="destructive"
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}

export function DeleteNoteButton({
  noteId,
  playerId,
}: {
  noteId: string;
  playerId: string;
}) {
  const t = useTranslations("Development");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteNote.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) toast.success(t("noteDeleted"));
    if (state.error) toast.error(t(state.error));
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
        <input type="hidden" name="noteId" value={noteId} />
        <input type="hidden" name="playerId" value={playerId} />
      </form>
      <ConfirmDialog
        open={open}
        title={t("deleteNoteTitle")}
        description={t("deleteNoteConfirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        tone="destructive"
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
