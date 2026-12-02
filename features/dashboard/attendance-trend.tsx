"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

import type { AttendancePoint } from "./metrics";

type Props = {
  points: AttendancePoint[];
  /** Read out to screen readers in place of the drawing. */
  summary: string;
};

/**
 * The squad's attendance month by month. The rate is also written next to it, so
 * the chart itself is decorative and needs no axes or tooltip.
 */
export function AttendanceTrend({ points, summary }: Props) {
  if (points.length < 2) return null;

  return (
    <div className="h-12 w-full" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={points}
          margin={{ top: 6, right: 2, bottom: 6, left: 2 }}
        >
          <YAxis domain={[0, 1]} hide />
          <Line
            type="monotone"
            dataKey="rate"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 2, fill: "var(--primary)", strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
