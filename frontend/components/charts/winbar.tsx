"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartTooltip } from "@/components/charts/ChartTooltip";

export type SetupRow = {
  setup: string;
  total_trades: number;
  win_rate: number; // 0..1
};

const MIN_TRADES_FOR_BEST = 3;

export function SetupWinBar({ rows }: { rows: SetupRow[] }) {
  const data = rows
    .filter((r) => r.total_trades > 0)
    .slice(0, 8)
    .map((r) => ({
      setup: r.setup,
      winPct: Number.isFinite(r.win_rate) ? Math.round(r.win_rate * 100) : 0,
      total_trades: r.total_trades,
    }));
  const totalTrades = rows.reduce((sum, row) => sum + row.total_trades, 0);
  const hasData = totalTrades > 0 && data.length > 0;
  const bestSetup = rows
    .filter((r) => r.total_trades >= MIN_TRADES_FOR_BEST)
    .sort((a, b) => b.win_rate - a.win_rate)[0];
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
        <p className="text-xs text-muted-foreground">Win rate by setup (min 3 trades). Percentages from few trades may not be reliable.</p>
      </CardHeader>
      <CardContent className="h-64">
        {!hasData ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>Not enough setup data yet.</div>
            <div>Add setups to trades to compare win rates.</div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis dataKey="setup" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip
                content={
                  <ChartTooltip
                    formatter={(value, _name, data) => {
                      const trades = (data as { total_trades?: number })?.total_trades;
                      const suffix = typeof trades === "number" ? ` (${trades} trades)` : "";
                      return [`${value}%${suffix}`, "Win %"];
                    }}
                  />
                }
              />
              <Legend />
              <Bar dataKey="winPct" name="Win %" fill="var(--chart-1)" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default SetupWinBar;
