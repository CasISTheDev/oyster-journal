export type Milestone = "first_trade" | "ten_trades" | "first_setup_five" | "fifty_trades" | "hundred_trades";

export const MILESTONE_LABELS: Record<Milestone, string> = {
  first_trade: "First trade",
  ten_trades: "10 trades",
  first_setup_five: "First setup with 5 trades",
  fifty_trades: "50 trades",
  hundred_trades: "100 trades",
};

/** Celebration milestones (trigger confetti): 10, 50, 100 trades. */
export const CELEBRATION_MILESTONES = [10, 50, 100] as const;

export function getMilestoneReached(
  totalTrades: number,
  setupsWith5Plus: number
): Milestone | null {
  if (totalTrades >= 100) return "hundred_trades";
  if (totalTrades >= 50) return "fifty_trades";
  if (setupsWith5Plus >= 1 && totalTrades >= 5) return "first_setup_five";
  if (totalTrades >= 10) return "ten_trades";
  if (totalTrades >= 1) return "first_trade";
  return null;
}
