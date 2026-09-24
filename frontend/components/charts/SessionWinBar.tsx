"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import type { SessionBucket } from "@/lib/timeAnalytics";

const MIN_TRADES_FOR_BEST = 3;

export function SessionWinBar({
  buckets,
  totalTrades,
}: {
  buckets: SessionBucket[];
  totalTrades: number;
}) {
  const data = buckets.map((b) => ({
    session: b.session,
    winPct: Number.isFinite(b.win_rate) ? Math.round(b.win_rate * 100) : 0,
    trades: b.trades,
    wins: b.wins,
  }));
  const hasData = totalTrades >= 1;
  const bestSession = buckets
    .filter((b) => b.trades >= MIN_TRADES_FOR_BEST)
    .sort((a, b) => b.win_rate - a.win_rate)[0];
  const takeaway =
    bestSession &&
    `Your best session: ${bestSession.session} (${Math.round(bestSession.win_rate * 100)}% win rate, ${bestSession.trades} trades).`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>When you trade best</CardTitle>
        {takeaway && (
          <p className="text-sm font-medium text-foreground">{takeaway}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Win rate by session (Asia, London, NY — UTC). Based on {totalTrades} {totalTrades === 1 ? "trade" : "trades"}.
        </p>
      </CardHeader>
      <CardContent className="h-64">
        {!hasData || totalTrades < 5 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>Need more trades</div>
            <div>Log at least 5 trades in this range to see session breakdown.</div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis dataKey="session" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip
                content={
                  <ChartTooltip
                    formatter={(value, _name, data) => {
                      const d = data as { trades?: number; wins?: number };
                      const suffix =
                        typeof d?.trades === "number"
                          ? ` (${d.wins ?? 0}/${d.trades} trades)`
                          : "";
                      return [`${value}%${suffix}`, "Win %"];
                    }}
                  />
                }
              />
              <Bar dataKey="winPct" name="Win %" fill="var(--chart-1)" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default SessionWinBar;
