import type { Trade } from "@/types/trade";

export type ProgressSummary = {
  tradesThisWeek: number;
  setupsWithEnoughData: number;
  weeklySummaryReady: boolean;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function computeProgress(trades: Trade[]): ProgressSummary {
  const now = Date.now();
  const weekAgo = now - 7 * MS_PER_DAY;
  const tradesThisWeek = trades.filter((t) => new Date(t.timestamp).getTime() >= weekAgo).length;

  const setupCounts = new Map<string, number>();
  for (const t of trades) {
    const s = (t.setup ?? "").trim();
    if (!s) continue;
    setupCounts.set(s, (setupCounts.get(s) ?? 0) + 1);
  }
  const setupsWithEnoughData = [...setupCounts.values()].filter((n) => n >= 5).length;

  const weeklySummaryReady = tradesThisWeek >= 5;

  return {
    tradesThisWeek,
    setupsWithEnoughData,
    weeklySummaryReady,
  };
}
