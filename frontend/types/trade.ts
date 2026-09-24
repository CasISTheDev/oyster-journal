//Trade type for the frontend
export type Trade = {
    id: string;
    symbol: string;
    direction: "long" | "short";
    entry_price: number;
    exit_price: number;
    quantity?: number; // position size; default 1. P&L = (exit − entry) × quantity (long) or (entry − exit) × quantity (short)
    timestamp: string; // ISO string from API
    result: "win" | "loss" | "break-even";
    notes: string | null;
    screenshot_url: string | null;
    setup: string | null;
    account_type?: "demo" | "live";
}
export type Stats = {
    total_trades: number;
    win_rate: number; // 0–100
    wins: number;
    losses: number;
    average_profit: number; // total_pnl / total_trades (same units as entry/exit price)
    total_pnl: number; // sum of per-trade P&L
    loss_rate: number;
    break_even_rate: number;
}