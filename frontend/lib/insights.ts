import type { Stats } from "@/types/trade";
import type { StreakRow } from "@/lib/streakAnalytics";
import type { SetupRow } from "@/lib/analytics";

export type InsightItem = {
  title: string;
  explanation: string;
  action: string;
};

const MIN_TRADES_RELIABLE = 5;
const MIN_TRADES_RISK = 20;

/** Win rate for logic/display: stats may send 0-1 or 0-100. */
function normalizeWinRatePct(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value)) return 0;
  return value <= 1 ? value * 100 : value;
}

export function generateInsights({
  stats,
  setupRows,
  streakRows,
}: {
  stats: Stats | null;
  setupRows: SetupRow[];
  streakRows: StreakRow[];
}): InsightItem[] {
  const insights: InsightItem[] = [];
  if (!stats) return insights;

  const totalTrades = stats.total_trades ?? 0;
  const baselineWinRatePct = Math.round(normalizeWinRatePct(stats.win_rate));

  // Insight 1: overall performance
  if (baselineWinRatePct < 40 && totalTrades >= MIN_TRADES_RISK) {
    insights.push({
      title: "Low win rate",
      explanation: `Your overall win rate is ${baselineWinRatePct}% across ${totalTrades} trades.`,
      action: "Review your setups and entry/exit conditions. Consider tightening criteria or reducing size.",
    });
  }

  // Insight 2: best setup
  const bestSetup = setupRows
    .filter((s) => s.total_trades >= MIN_TRADES_RELIABLE)
    .sort((a, b) => b.win_rate - a.win_rate)[0];

  if (bestSetup) {
    const pct = Math.round(bestSetup.win_rate * 100);
    insights.push({
      title: "Best setup",
      explanation: `"${bestSetup.setup}" has your highest win rate (${pct}%) with ${bestSetup.total_trades} trades.`,
      action: "Double down on this setup when conditions align; avoid overtrading it.",
    });
  }

  // Insight 3: post-loss degradation (tilt risk)
  const afterLoss = streakRows.find((r) => r.prior === "loss");
  const afterWin = streakRows.find((r) => r.prior === "win");

  if (
    afterLoss &&
    afterWin &&
    afterLoss.trades >= MIN_TRADES_RELIABLE &&
    afterWin.trades >= MIN_TRADES_RELIABLE &&
    afterLoss.win_rate + 0.15 < afterWin.win_rate
  ) {
    const drop = Math.round((afterWin.win_rate - afterLoss.win_rate) * 100);
    insights.push({
      title: "Tilt risk",
      explanation: `You lose ${drop}% more after a loss than your baseline. Win rate after a loss: ${Math.round(afterLoss.win_rate * 100)}%.`,
      action: "Stop trading after 1 loss for 20 minutes. Reset before the next trade.",
    });
  }

  return insights.slice(0, 5);
}

/** Win rate for display: stats may send 0–1 or 0–100. */
function winRatePct(stats: Stats | null): number | null {
  if (!stats) return null;
  return Math.round(normalizeWinRatePct(stats.win_rate));
}

export type PerformanceSummary = {
  keyNumbers: string;
  summary: string | null;
};

export function getPerformanceSummary(
  stats: Stats | null,
  setupRows: SetupRow[],
  insights: InsightItem[]
): PerformanceSummary | null {
  if (!stats) return null;
  const pct = winRatePct(stats);
  if (pct == null) return null;
  const total = stats.total_trades ?? 0;
  const bestSetup = setupRows
    .filter((s) => s.total_trades >= 3)
    .sort((a, b) => b.win_rate - a.win_rate)[0];
  const bestName = bestSetup?.setup ?? "—";
  const keyNumbers = `${pct}% win rate · ${total} trades · Best: ${bestName}`;
  const caution = insights.find(
    (i) => i.title === "Tilt risk" || i.title === "Low win rate"
  );
  const summary = caution
    ? `Watch out: ${caution.title === "Tilt risk" ? "win rate drops after a loss." : "overall win rate is low."}`
    : null;
  return { keyNumbers, summary };
}
