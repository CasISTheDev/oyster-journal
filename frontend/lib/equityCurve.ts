import type { Trade } from "@/types/trade";

export type EquityPoint = {
  date: string;
  timestamp: number;
  cumulativePnl: number;
};

export type DrawdownPoint = {
  date: string;
  timestamp: number;
  drawdown: number;
};

/** P&L = (exit − entry) × quantity (long) or (entry − exit) × quantity (short). */
function pnlPoints(trade: Trade): number {
  const qty = (trade.quantity != null && trade.quantity > 0) ? trade.quantity : 1;
  const points = trade.exit_price - trade.entry_price;
  const signed = trade.direction === "long" ? points : -points;
  return signed * qty;
}

/** Sort trades by timestamp and compute cumulative P&L series. */
export function computeEquityCurve(trades: Trade[]): EquityPoint[] {
  const sorted = [...trades].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  let cumulative = 0;
  const result: EquityPoint[] = [];
  for (const t of sorted) {
    cumulative += pnlPoints(t);
    const ts = new Date(t.timestamp).getTime();
    const dateStr = new Date(t.timestamp).toISOString().slice(0, 10);
    result.push({ date: dateStr, timestamp: ts, cumulativePnl: cumulative });
  }
  return result;
}

/** Compute drawdown from equity curve: running max, drawdown = current - running max. */
export function computeDrawdown(equityCurve: EquityPoint[]): DrawdownPoint[] {
  let peak = 0;
  return equityCurve.map((p) => {
    if (p.cumulativePnl > peak) peak = p.cumulativePnl;
    const drawdown = p.cumulativePnl - peak;
    return {
      date: p.date,
      timestamp: p.timestamp,
      drawdown: drawdown <= 0 ? drawdown : 0,
    };
  });
}
