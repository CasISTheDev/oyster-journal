"use client";

import { useEffect, useState } from "react";
import { useSpring } from "motion/react";

type PerformanceGaugeProps = {
  winRate: number; // 0–100
  filteredCount?: number;
  totalCount?: number;
  setupFilter?: string;
  wins?: number;
  losses?: number;
  averagePnl?: number | null;
  minTradesReliable?: number;
  /** When true, show only the bar (no duplicate win rate / W-L / trade count text). */
  compact?: boolean;
};

export function PerformanceGauge({
  winRate,
  filteredCount = 0,
  totalCount = 0,
  setupFilter = "ALL",
  wins = 0,
  losses = 0,
  averagePnl = null,
  minTradesReliable = 5,
  compact = false,
}: PerformanceGaugeProps) {
  const spring = useSpring(0, { stiffness: 80, damping: 24 });
  const [displayRate, setDisplayRate] = useState(winRate);

  useEffect(() => {
    spring.set(winRate);
  }, [winRate, spring]);

  useEffect(() => {
    const unsub = spring.on("change", (v) => setDisplayRate(v));
    return () => unsub();
  }, [spring]);

  const winRateValue = Math.min(100, Math.max(0, Number.isFinite(displayRate) ? displayRate : 0));
  const hasEnoughData = filteredCount >= minTradesReliable;
  const pnlNegative = typeof averagePnl === "number" && Number.isFinite(averagePnl) && averagePnl < 0;

  const fillColor = !hasEnoughData
    ? "var(--muted-foreground)"
    : pnlNegative
      ? "var(--chart-2)"
      : winRateValue >= 60
        ? "var(--chart-1)" // green
        : winRateValue >= 40
          ? "var(--chart-5)" // purple
          : "var(--chart-2)"; // red

  const label = !hasEnoughData
    ? "Not enough data"
    : pnlNegative
      ? "Losing"
      : winRateValue >= 60
        ? "Good"
        : winRateValue >= 40
          ? "OK"
          : "Improve";

  // Bar represents performance: low when losing or poor, high when doing well
  const barValue = !hasEnoughData
    ? 0
    : pnlNegative
      ? Math.min(25, winRateValue * 0.4) // losing = short bar (max ~25%)
      : winRateValue;

  const bar = (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Poor</span>
        <span className="font-medium text-foreground">{label}</span>
        <span>Great</span>
      </div>
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(barValue)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Performance"
      >
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{
            width: `${barValue}%`,
            backgroundColor: fillColor,
          }}
        />
      </div>
    </div>
  );

  if (compact) {
    return bar;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr,auto]">
        {bar}
        <div className="flex flex-col gap-1 text-center sm:text-left">
          <div className="text-2xl font-semibold tabular-nums tracking-tight">
            {Math.round(winRateValue)}%
          </div>
          <div className="text-xs text-muted-foreground">Win rate</div>
          <div className="text-xs text-muted-foreground font-mono tabular-nums">
            {wins}W / {losses}L
          </div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Showing {filteredCount} of {totalCount} trades
        {setupFilter !== "ALL" ? ` for setup "${setupFilter}"` : ""}.
      </p>
    </div>
  );
}
