"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

import type { TrendPoint } from "./ratings";

type Props = {
  points: TrendPoint[];
  /** Read out to screen readers in place of the drawing. */
  summary: string;
};

/**
 * A small rating trend for one category. The score is also written next to it, so
 * the chart itself is decorative and needs no axes or tooltip.
 */
export function RatingTrend({ points, summary }: Props) {
  if (points.length < 2) return null;

  return (
    <div className="h-14 w-full" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={points}
          margin={{ top: 6, right: 2, bottom: 6, left: 2 }}
        >
          <YAxis domain={[1, 10]} hide />
          <Line
            type="monotone"
            dataKey="score"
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
