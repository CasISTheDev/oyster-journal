import type { Trade } from "@/types/trade";

const RESOLVED = new Set<Trade["result"]>(["win", "loss", "break-even"]);

/**
 * Compute current and best win streak from resolved trades (chronological).
 * A win streak is consecutive wins; loss or breakeven resets it.
 */
export function computeWinStreaks(trades: Trade[]): {
  current: number;
  best: number;
} {
  const resolved = trades
    .filter((t) => RESOLVED.has(t.result))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  if (resolved.length === 0) return { current: 0, best: 0 };

  let run = 0;
  let best = 0;
  for (const t of resolved) {
    if (t.result === "win") {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  const current = resolved.length > 0 && resolved[resolved.length - 1].result === "win" ? run : 0;
  return { current, best };
}
