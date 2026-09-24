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

export type StreakRow = {
  prior: "win" | "loss" | "breakeven" | "none";
  trades: number;
  win_rate: number; 
};

function label(prior: StreakRow["prior"]) {
  if (prior === "none") return "First"; // First trade
  if (prior === "breakeven") return "After BE"; // After break-even trade
  if (prior === "win") return "After Win"; // After win trade
  return "After Loss"; // After loss trade
}

export function StreakWinBar({
  globalRows,
  filteredRows,
  filterLabel,
}: {
  globalRows: StreakRow[];
  filteredRows: StreakRow[];
  filterLabel: string;
}) {
  const labelText = filterLabel === "ALL" ? "Selected setup" : filterLabel;
  const toData = (rows: StreakRow[], prefix: string) =>
    rows.map((r) => ({
      bucket: label(r.prior),
      key: `${prefix}-${r.prior}`,
      winPct: Number.isFinite(r.win_rate) ? Math.round(r.win_rate * 100) : 0,
      trades: r.trades,
    }));

  // Side-by-side comparison dataset by bucket
  const base = toData(globalRows, "all");
  const filt = toData(filteredRows, "f");

  const map = new Map<string, any>();
  for (const r of base) {
    map.set(r.bucket, {
      bucket: r.bucket,
      all: r.winPct,
      tradesAll: r.trades,
    });
  }
  for (const r of filt) {
    map.set(r.bucket, {
      ...(map.get(r.bucket) ?? { bucket: r.bucket }),
      filtered: r.winPct,
      tradesFiltered: r.trades,
    });
  }

  const data = Array.from(map.values());
  const totalTrades = globalRows.reduce((sum, row) => sum + row.trades, 0);
  const hasData = totalTrades > 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Win % after prior outcome</CardTitle>
        <p className="text-xs text-muted-foreground">How your next trade changes after each outcome.</p>
      </CardHeader>
      <CardContent className="h-64">
        {!hasData ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>Not enough resolved outcomes to compare streaks.</div>
            <div>Mark trades as win/loss/breakeven to unlock this chart.</div>
          </div>
        ) : (
          <>
            <div className="mb-2 text-xs text-muted-foreground">
              Comparing <span className="font-medium text-foreground">All</span> vs{" "}
              <span className="font-medium text-foreground">{labelText}</span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip
                  content={
                    <ChartTooltip
                      formatter={(value, name, data) => {
                        const row = data as {
                          tradesAll?: number;
                          tradesFiltered?: number;
                        };
                        const trades =
                          name === "All" ? row?.tradesAll : row?.tradesFiltered;
                        const suffix = typeof trades === "number" ? ` (${trades} trades)` : "";
                        return [`${value}%${suffix}`, name ?? ""];
                      }}
                    />
                  }
                />
                <Legend />
                <Bar dataKey="all" name="All" fill="var(--chart-1)" />
                <Bar dataKey="filtered" name={labelText} fill="var(--chart-5)" />
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-2 max-w-xl space-y-1 text-xs leading-relaxed text-muted-foreground">
              <p>"First" means the first trade in your history. Use this to see if results change after a win or loss.</p>
              <p>The streak comparison uses the Stats setup filter above. Change the dropdown there to compare a different setup against All.</p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default StreakWinBar;
