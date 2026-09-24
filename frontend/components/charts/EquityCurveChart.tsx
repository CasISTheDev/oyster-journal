"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import type { EquityPoint } from "@/lib/equityCurve";

export function EquityCurveChart({
  data,
  totalTrades,
}: {
  data: EquityPoint[];
  totalTrades: number;
}) {
  const hasData = data.length > 0;

  const values = hasData ? data.map((d) => d.cumulativePnl) : [];
  const dataMin = values.length ? Math.min(...values) : 0;
  const dataMax = values.length ? Math.max(...values) : 0;
  const maxAbs = Math.max(Math.abs(dataMin), Math.abs(dataMax), 0);
  const useDollars = maxAbs >= 1000;
  const scaleDivisor = useDollars ? 100 : 1;
  const unitLabel = useDollars ? "P&L ($)" : "P&L (pts)";
  const scaledMin = dataMin / scaleDivisor;
  const scaledMax = dataMax / scaleDivisor;

  const yDomain = (() => {
    if (!hasData || values.length === 0) return [0, 0];
    const paddingPct = 0.05;
    const range = Math.max(scaledMax - scaledMin, 1e-6);
    const padding = range * paddingPct;
    let min = Math.min(0, scaledMin) - padding;
    let max = Math.max(0, scaledMax) + padding;
    if (min >= max) {
      min = scaledMin - padding;
      max = scaledMax + padding;
    }
    if (min >= max) {
      min = min - 1;
      max = max + 1;
    }
    return [min, max];
  })();

  const formatY = (v: number) => {
    const n = Number(v);
    if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
    if (Math.abs(n) < 0.01 && n !== 0) return n.toFixed(2);
    return n.toFixed(2);
  };

  const chartData = hasData ? data.map((d) => ({ ...d, cumulativePnl: d.cumulativePnl / scaleDivisor })) : [];
  const tooltipSuffix = useDollars ? " $" : " pts";

  return (
    <Card>
      <CardHeader>
        <CardTitle>P&L over time</CardTitle>
        <p className="text-xs text-muted-foreground">
          Cumulative P&L {useDollars ? "in $ (price units ÷100 when values are large). " : "(points). "}
          Based on {totalTrades} {totalTrades === 1 ? "trade" : "trades"}.
        </p>
      </CardHeader>
      <CardContent className="h-64">
        {!hasData ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <div>No trades in this range.</div>
            <div>Log trades to see your equity curve.</div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => {
                  const d = new Date(v);
                  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
                }}
              />
              <YAxis
                domain={yDomain as [number, number]}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => formatY(Number(v))}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    labelFormatter={(label) => String(label)}
                    formatter={(value) => [`${Number(value).toFixed(2)}${tooltipSuffix.trim()}`, unitLabel]}
                  />
                }
              />
              <Line
                type="monotone"
                dataKey="cumulativePnl"
                name={unitLabel}
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default EquityCurveChart;
