import type { Trade } from "@/types/trade";

export type SetupRow = {
    setup: string;
    total_trades: number;
    // Fraction of wins for this setup (0..1).
    win_rate: number;
    wins: number;
    losses: number;
    // Average PnL per trade for this setup (positive or negative).
    average_profit: number;
    // Fraction of losses for this setup (0..1).
    loss_rate: number;
    breakevens: number;
};

type SetupAccumulator = {
    total_trades: number;
    wins: number;
    losses: number;
    breakevens: number;
    // Running sum of per-trade PnL so we can compute an average later.
    total_profit: number;
};

export function calculateSetupRows(trades: Trade[]): SetupRow[] {
    // Aggregate trades by setup name.
    const map = new Map<string, SetupAccumulator>();

    for (const t of trades) {
        // Normalize setup name and skip empty values.
        const setup = (t.setup ?? "").trim();
        if (!setup) continue;

        // Create or reuse the accumulator for this setup.
        const current =
        map.get(setup) ?? {
            total_trades: 0,
            wins: 0,
            losses: 0,
            breakevens: 0,
            total_profit: 0,
        };
        
        // Update counts based on result.
        current.total_trades++;
        if (t.result === "win") current.wins++;
        else if (t.result === "loss") current.losses++;
        else current.breakevens++;

        // P&L = (exit − entry) × quantity (long) or (entry − exit) × quantity (short).
        const qty = (t.quantity != null && t.quantity > 0) ? t.quantity : 1;
        const priceDiff = t.direction === "long" ? t.exit_price - t.entry_price : t.entry_price - t.exit_price;
        current.total_profit += priceDiff * qty;

        // Persist the accumulator for this setup.
        map.set(setup, current);

    }

    // Convert accumulators to output rows with derived rates.
    const rows: SetupRow[] = []; 
    for (const [setup, v] of map.entries()){
        const win_rate = v.total_trades ? v.wins / v.total_trades : 0;
        const loss_rate = v.total_trades ? v.losses / v.total_trades : 0;
        const average_profit = v.total_trades ? v.total_profit / v.total_trades : 0;

        rows.push({
            setup,
            total_trades: v.total_trades,
            win_rate,
            wins: v.wins,
            losses: v.losses,
            average_profit,
            loss_rate,
            breakevens: v.breakevens,
        });
        
        
    }
    // Show most-used setups first.
    rows.sort((a, b) => b.total_trades - a.total_trades);
    return rows;
}