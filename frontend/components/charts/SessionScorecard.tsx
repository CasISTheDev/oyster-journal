"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ESTPeriodBucket } from "@/lib/timeAnalytics";

const MIN_TRADES_FOR_BEST = 3;
/** Display order: Premarket, Normal Premarket, Market hours, After hours; Other last if present. */
const PERIOD_ORDER: ESTPeriodBucket["period"][] = [
  "Premarket",
  "Normal Premarket",
  "Market hours",
  "After hours",
  "Other",
];

export function SessionScorecard({
  buckets,
  totalTrades,
}: {
  buckets: ESTPeriodBucket[];
  totalTrades: number;
}) {
  const bucketMap = new Map(buckets.map((b) => [b.period, b]));
  const bestPeriod = buckets
    .filter((b) => b.trades >= MIN_TRADES_FOR_BEST && b.period !== "Other")
    .sort((a, b) => b.win_rate - a.win_rate)[0];
  const takeaway =
    bestPeriod &&
    `Your best period: ${bestPeriod.period} (${Math.round(bestPeriod.win_rate * 100)}% win rate, ${bestPeriod.trades} trades).`;
  const hasData = totalTrades >= 1;
  const showScorecard = totalTrades >= 5;
  const displayBuckets = PERIOD_ORDER.filter(
    (p) => p === "Other" ? (bucketMap.get(p)?.trades ?? 0) > 0 : true
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>When you trade best</CardTitle>
        <p className="text-sm font-semibold text-foreground">
          All times EST (Eastern) — market periods
        </p>
        {takeaway && (
          <p className="text-sm font-medium text-muted-foreground">{takeaway}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Win rate by time of day (EST). Based on {totalTrades}{" "}
          {totalTrades === 1 ? "trade" : "trades"}.
        </p>
      </CardHeader>
      <CardContent className="min-h-[320px]">
        {!hasData || !showScorecard ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>Need more trades</div>
            <div>Log at least 5 trades in this range to see breakdown by EST period.</div>
          </div>
        ) : (
          <>
            {/* Timeline strip: Premarket (orange), Normal Premarket (peach), Market hours (green), After hours (blue) */}
            <div className="mb-4 rounded-lg border border-border bg-muted/20 p-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                EST market periods
              </p>
              <div className="flex gap-0.5 overflow-hidden rounded-md text-xs">
                <div
                  className="flex-1 bg-amber-500/80 py-1.5 text-center font-medium text-amber-950"
                  title="Premarket 4:00–8:00 AM EST"
                >
                  Premarket
                </div>
                <div
                  className="flex-1 bg-amber-300/80 py-1.5 text-center font-medium text-amber-950"
                  title="Normal Premarket 8:00–9:30 AM EST"
                >
                  Normal
                </div>
                <div
                  className="flex-1 bg-emerald-500/90 py-1.5 text-center font-medium text-emerald-950"
                  title="Market hours 9:30 AM–4:00 PM EST"
                >
                  Market
                </div>
                <div
                  className="flex-1 bg-blue-600/90 py-1.5 text-center font-medium text-blue-100"
                  title="After hours 4:00–8:00 PM EST"
                >
                  After hours
                </div>
              </div>
              <p className="mt-1.5 text-[10px] text-muted-foreground">
                4:00 AM · 8:00 · 9:30 · 4:00 PM · 8:00 PM EST
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {displayBuckets.map((period) => {
                const b = bucketMap.get(period) ?? {
                  period,
                  trades: 0,
                  wins: 0,
                  win_rate: 0,
                  timeRange: "",
                };
                const winPct = Number.isFinite(b.win_rate) ? Math.round(b.win_rate * 100) : 0;
                const isBest =
                  bestPeriod?.period === period && b.trades >= MIN_TRADES_FOR_BEST;
                return (
                  <div
                    key={period}
                    className={`rounded-lg border p-3 ${
                      isBest
                        ? "border-primary/50 bg-primary/10"
                        : "border-border bg-muted/20"
                    }`}
                  >
                    <div className="text-sm font-semibold text-foreground">
                      {period}
                      {isBest && (
                        <span className="ml-1.5 text-xs font-medium text-success">
                          (best)
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{b.timeRange} EST</div>
                    <div className="mt-1 font-mono text-xl tabular-nums text-foreground">
                      {b.trades > 0 ? `${winPct}%` : "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Win rate · {b.trades} {b.trades === 1 ? "trade" : "trades"}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default SessionScorecard;
