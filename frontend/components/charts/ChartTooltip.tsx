"use client";

import type { TooltipContentProps } from "recharts";

/** Outcome distribution (donut) name/key -> color so tooltip dot matches segment (e.g. red for losses). */
const OUTCOME_COLORS: Record<string, string> = {
  Wins: "var(--chart-1)",
  Losses: "var(--chart-2)",
  Breakevens: "var(--chart-3)",
  win: "var(--chart-1)",
  loss: "var(--chart-2)",
  breakeven: "var(--chart-3)",
};

/** Shared tooltip for Recharts: glass-style box matching app cards, no default white box. */
export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
  labelFormatter,
}: Partial<TooltipContentProps<number, string>> & {
  formatter?: (value: number | string, name: string, item: unknown) => [string, string] | string;
  labelFormatter?: (label: string) => string;
}) {
  if (!active || !payload?.length) return null;

  const title = label != null ? (labelFormatter ? labelFormatter(String(label)) : String(label)) : null;

  return (
    <div className="chart-tooltip rounded-xl border border-border/80 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-card/90">
      {title && (
        <div className="mb-1.5 border-b border-border/60 pb-1.5 text-xs font-medium text-foreground">
          {title}
        </div>
      )}
      <ul className="space-y-1">
        {payload.map((entry, i) => {
          let valueStr = String(entry.value);
          let nameStr = entry.name ?? "";
          if (formatter && entry.value != null) {
            const data = entry.payload ?? entry;
            const formatted = formatter(entry.value, entry.name ?? "", data);
            if (Array.isArray(formatted)) {
              valueStr = formatted[0];
              nameStr = formatted[1];
            } else {
              valueStr = formatted;
            }
          }
          const payloadKey = (entry.payload as { key?: string })?.key;
          const color =
            entry.color ??
            OUTCOME_COLORS[entry.name ?? ""] ??
            OUTCOME_COLORS[payloadKey ?? ""] ??
            "var(--chart-1)";
          return (
            <li key={i} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                  aria-hidden
                />
                {nameStr}
              </span>
              <span className="font-mono font-medium tabular-nums text-foreground">{valueStr}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
