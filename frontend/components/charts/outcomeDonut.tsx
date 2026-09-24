"use client";

import { PieChart, Pie, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartTooltip } from "@/components/charts/ChartTooltip";

const COLORS = {
  win: "var(--chart-1)",
  loss: "var(--chart-2)",
  breakeven: "var(--chart-3)",
};

export function OutcomeDonut({
  wins,
  losses,
  breakevens,
}: {
  wins: number;
  losses: number;
  breakevens: number;
}) {
  const data = [
    { name: "Wins", key: "win", value: wins },
    { name: "Losses", key: "loss", value: losses },
    { name: "Breakevens", key: "breakeven", value: breakevens },
  ].filter((d) => d.value > 0);

  const total = wins + losses + breakevens;
  const hasData = total > 0 && data.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Outcome Distribution</CardTitle>
        <p className="text-xs text-muted-foreground">Distribution of results in current filter.</p>
      </CardHeader>
      <CardContent className="h-64">
        {!hasData ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>No outcome data yet.</div>
            <div>Log a few trades to unlock this chart.</div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={85}
                stroke="var(--border)"
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={COLORS[entry.key as keyof typeof COLORS]}
                  />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default OutcomeDonut;
