"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

/** One bar: the label on the axis, the value it draws and how to write it. */
export type BarRow = {
  label: string;
  value: number;
  /** The value already formatted for the page's locale. */
  display: string;
};

type Props = {
  rows: BarRow[];
  /** Read out to screen readers in place of the drawing. */
  summary: string;
  /** Zero-centred bars, coloured by sign, for changes that can go down. */
  signed?: boolean;
  labelWidth?: number;
};

const POSITIVE = "#2f7d5d";

/**
 * Horizontal bars with the value written at the end of each one. The numbers are
 * always visible, so the chart needs no tooltip and stays readable without a
 * pointer.
 */
export function HorizontalBars({
  rows,
  summary,
  signed = false,
  labelWidth = 120,
}: Props) {
  if (rows.length === 0) return null;

  return (
    <div
      className="w-full"
      style={{ height: rows.length * 34 + 20 }}
      role="img"
      aria-label={summary}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 56, bottom: 4, left: 4 }}
          barCategoryGap={6}
        >
          <XAxis type="number" hide={!signed} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="label"
            width={labelWidth}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--foreground)", fontSize: 12 }}
          />
          {signed ? <ReferenceLine x={0} stroke="var(--border)" /> : null}
          <Bar dataKey="value" isAnimationActive={false} maxBarSize={18}>
            {rows.map((row) => (
              <Cell
                key={row.label}
                fill={
                  signed
                    ? row.value < 0
                      ? "var(--destructive)"
                      : POSITIVE
                    : "var(--primary)"
                }
              />
            ))}
            <LabelList
              dataKey="display"
              position="right"
              fill="var(--muted-foreground)"
              fontSize={12}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
