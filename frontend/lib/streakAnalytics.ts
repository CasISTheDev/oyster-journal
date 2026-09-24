import type { Trade } from "@/types/trade";

type Outcome = "win" | "loss" | "breakeven" | "none";

export type StreakRow = {
  prior: Outcome;
  trades: number;
  wins: number;
  win_rate: number;
};

const VALID_RESULTS = new Set<Trade["result"]>(["win", "loss", "break-even"]);

export function computeStreakStats(trades: Trade[]): StreakRow[] {
  const resolved = trades.filter((t) => VALID_RESULTS.has(t.result));
  if (resolved.length === 0) return [];

  // Ensure chronological order
  const ordered = [...resolved].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const buckets: Record<Outcome, { trades: number; wins: number }> = {
    none: { trades: 0, wins: 0 },
    win: { trades: 0, wins: 0 },
    loss: { trades: 0, wins: 0 },
    breakeven: { trades: 0, wins: 0 },
  };

  const toOutcome = (result: Trade["result"] | "none"): Outcome =>
    result === "break-even" ? "breakeven" : result;

  for (let i = 0; i < ordered.length; i++) {
    const prior: Outcome =
      i === 0 ? "none" : toOutcome(ordered[i - 1].result);

    buckets[prior].trades += 1;
    if (ordered[i].result === "win") {
      buckets[prior].wins += 1;
    }
  }

  return (Object.keys(buckets) as Outcome[]).map((k) => {
    const t = buckets[k];
    return {
      prior: k,
      trades: t.trades,
      wins: t.wins,
      win_rate: t.trades > 0 ? t.wins / t.trades : 0,
    };
  });
}
