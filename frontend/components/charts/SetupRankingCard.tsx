"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { SetupRow } from "@/lib/analytics";

const MIN_TRADES_FOR_RANKING = 3;
/** Below this, win rate % is flagged as potentially unreliable. */
const MIN_TRADES_RELIABLE = 5;

/** Tier from win rate: S 70%+, A 60–69%, B 50–59%, C 40–49%, D &lt;40%. */
function getTier(winPct: number): "S" | "A" | "B" | "C" | "D" {
  if (winPct >= 70) return "S";
  if (winPct >= 60) return "A";
  if (winPct >= 50) return "B";
  if (winPct >= 40) return "C";
  return "D";
}

const TIER_STYLES: Record<string, string> = {
  S: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/40",
  A: "bg-primary/20 text-primary border-primary/40",
  B: "bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/40",
  C: "bg-muted text-muted-foreground border-border",
  D: "bg-destructive/20 text-destructive border-destructive/40",
};

export function SetupRankingCard({ rows }: { rows: SetupRow[] }) {
  const ranked = rows
    .filter((r) => r.total_trades >= MIN_TRADES_FOR_RANKING)
    .sort((a, b) => b.win_rate - a.win_rate)
    .slice(0, 8);
  const totalTrades = rows.reduce((sum, row) => sum + row.total_trades, 0);
  const hasData = totalTrades > 0 && ranked.length > 0;
  const bestSetup = ranked[0];
  const takeaway =
    bestSetup &&
    `Best setup: ${bestSetup.setup} (${Math.round(bestSetup.win_rate * 100)}% win rate).`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top setups (Win Rate)</CardTitle>
        {takeaway && (
          <p className="text-sm font-medium text-foreground">{takeaway}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Tier list by performance (min 3 trades). S = 70%+, A = 60–69%, B = 50–59%, C = 40–49%, D = &lt;40%. D-tier: consider stopping. Percentages from few trades may not be reliable; log more for clearer signals.
        </p>
      </CardHeader>
      <CardContent className="min-h-[320px]">
        {!hasData ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>Not enough setup data yet.</div>
            <div>Add setups to trades to compare win rates (min 3 trades per setup).</div>
          </div>
        ) : (
          <ul className="space-y-2" role="list">
            {ranked.map((r, i) => {
              const winPct = Number.isFinite(r.win_rate) ? Math.round(r.win_rate * 100) : 0;
              const tier = getTier(winPct);
              const lowSample = r.total_trades < MIN_TRADES_RELIABLE;
              const isDTier = tier === "D";
              return (
                <li
                  key={r.setup}
                  className={`flex h-12 items-center gap-3 rounded-md border px-3 ${isDTier ? "border-destructive/50 bg-destructive/5" : ""}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border text-xs font-bold tabular-nums ${TIER_STYLES[tier]}`}
                  >
                    {tier}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {i + 1}. {r.setup}
                  </span>
                  {isDTier && (
                    <span className="shrink-0 rounded bg-destructive/20 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                      Stop Doing This
                    </span>
                  )}
                  {lowSample && !isDTier && (
                    <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Low sample
                    </span>
                  )}
                  <span className="shrink-0 text-sm font-mono tabular-nums text-muted-foreground">
                    {winPct}% ({r.wins}/{r.total_trades}) · {r.total_trades} trades
                  </span>
                  <div className="w-24 shrink-0">
                    <Progress value={winPct} className="h-1.5" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default SetupRankingCard;
