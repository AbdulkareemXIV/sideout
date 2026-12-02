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
  deleteRubricCategory,
  saveRubricCategory,
  type DevelopmentActionState,
} from "@/features/development/actions";

const idle: DevelopmentActionState = { error: null, done: false };

export type CategoryInput = {
  id: string;
  name: string;
  description: string;
  levels: Record<string, string>;
  sortOrder: number;
};

function RubricCategoryForm({
  category,
  onDone,
}: {
  category?: CategoryInput;
  onDone?: () => void;
}) {
  const t = useTranslations("Rubric");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    saveRubricCategory.bind(null, locale),
    idle,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.done) {
      toast.success(t("saved"));
      if (!category) formRef.current?.reset();
      onDone?.();
    }
  }, [state, t, category, onDone]);

  const error = state.error ? t(state.error) : null;
  const fieldError = (name: string) => (state.field === name ? error : null);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      {category ? <input type="hidden" name="id" value={category.id} /> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`name-${category?.id ?? "new"}`}>
            {t("name")} <RequiredMark label={t("required")} />
          </Label>
          <Input
            id={`name-${category?.id ?? "new"}`}
            name="name"
            required
            maxLength={60}
            defaultValue={category?.name}
          />
          <FieldError
            id={`name-${category?.id ?? "new"}-error`}
            message={fieldError("name")}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`sort-${category?.id ?? "new"}`}>
            {t("sortOrder")}
          </Label>
          <Input
            id={`sort-${category?.id ?? "new"}`}
            name="sortOrder"
            type="number"
            min={0}
            max={999}
            defaultValue={category?.sortOrder ?? 0}
            className="max-w-24"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`description-${category?.id ?? "new"}`}>
          {t("description")}
        </Label>
        <Textarea
          id={`description-${category?.id ?? "new"}`}
          name="description"
          maxLength={400}
          defaultValue={category?.description}
          className="min-h-16"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["1", "5", "10"] as const).map((level) => (
          <div key={level} className="flex flex-col gap-2">
            <Label htmlFor={`level${level}-${category?.id ?? "new"}`}>
              {t(`level${level}` as "level1" | "level5" | "level10")}
            </Label>
            <Textarea
              id={`level${level}-${category?.id ?? "new"}`}
              name={`level${level}`}
              maxLength={200}
              defaultValue={category?.levels[level]}
              className="min-h-16"
            />
          </div>
        ))}
      </div>

      {state.error && !state.field ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        {onDone ? (
          <Button type="button" variant="outline" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function RubricCategoryCard({ category }: { category: CategoryInput }) {
  const t = useTranslations("Rubric");
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    deleteRubricCategory.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) toast.success(t("deleted"));
    if (state.error) toast.error(t(state.error));
  }, [state, t]);

  if (editing) {
    return (
      <li>
        <RubricCategoryForm
          category={category}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  const levels = ["1", "5", "10"].filter((level) => category.levels[level]);

  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <span className="font-medium">{category.name}</span>
          {category.description ? (
            <span className="text-sm text-muted-foreground">
              {category.description}
            </span>
          ) : null}
        </div>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setEditing(true)}
          >
            {t("edit")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirming(true)}
          >
            {t("delete")}
          </Button>
        </div>
      </div>

      {levels.length > 0 ? (
        <dl className="grid gap-1 text-sm">
          {levels.map((level) => (
            <div key={level} className="flex gap-2">
              <dt className="w-16 shrink-0 text-muted-foreground">
                {level} / 10
              </dt>
              <dd>{category.levels[level]}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <form ref={formRef} action={formAction} className="hidden">
        <input type="hidden" name="id" value={category.id} />
      </form>
      <ConfirmDialog
        open={confirming}
        title={t("deleteTitle")}
        description={t("deleteConfirm", { name: category.name })}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        tone="destructive"
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          formRef.current?.requestSubmit();
        }}
      />
    </li>
  );
}

export function NewRubricCategory() {
  return <RubricCategoryForm />;
}
