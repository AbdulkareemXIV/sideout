"use client";

import { useActionState, useEffect } from "react";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  saveAttendance,
  type PracticeActionState,
} from "@/features/practice/actions";
import { attendanceStatuses } from "@/features/practice/schemas";

const idle: PracticeActionState = { error: null, done: false };

export type RosterEntry = {
  id: string;
  name: string;
  jersey: number | null;
  status: (typeof attendanceStatuses)[number];
};

export function AttendanceForm({
  eventId,
  roster,
}: {
  eventId: string;
  roster: RosterEntry[];
}) {
  const t = useTranslations("Schedule");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    saveAttendance.bind(null, locale),
    idle,
  );

  useEffect(() => {
    if (state.done) {
      toast.success(t("attendanceSaved"));
    }
  }, [state, t]);

  useEffect(() => {
    if (state.error) {
      toast.error(t(state.error));
    }
  }, [state, t]);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <input type="hidden" name="eventId" value={eventId} />

      <ul className="flex flex-col divide-y">
        {roster.map((player) => (
          <li
            key={player.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <span className="text-sm font-medium">
              {player.jersey !== null ? `#${player.jersey} ` : ""}
              {player.name}
            </span>

            <fieldset className="flex flex-wrap items-center gap-3">
              <legend className="sr-only">{player.name}</legend>
              {attendanceStatuses.map((status) => (
                <label
                  key={status}
                  className="flex min-h-9 items-center gap-1.5 text-sm"
                >
                  <input
                    type="radio"
                    name={`status.${player.id}`}
                    value={status}
                    defaultChecked={player.status === status}
                    className="size-4 accent-primary"
                  />
                  {t(status)}
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? t("savingAttendance") : t("saveAttendance")}
        </Button>
      </div>
    </form>
  );
}
