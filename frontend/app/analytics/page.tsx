"use client";
//This is the analytics page for the app
import { generateInsights, getPerformanceSummary } from "@/lib/insights";
import {useEffect, useMemo, useState} from "react";
import type { Trade, Stats } from "@/types/trade";
import {calculateSetupRows} from "@/lib/analytics";
import { computeStreakStats } from "@/lib/streakAnalytics";
import { PageContainer } from "@/components/PageContainer";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import {Alert, AlertDescription} from "@/components/ui/alert";
import { motion } from "motion/react";
import { Loader2, Printer } from "lucide-react";
import {Button} from "@/components/ui/button";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table";
import { Select } from "@/components/ui/select";

import OutcomeDonut from "@/components/charts/outcomeDonut";
import { SetupRankingCard } from "@/components/charts/SetupRankingCard";
import { WeeklySummaryCard } from "@/components/WeeklySummaryCard";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useDateRange } from "@/contexts/DateRangeContext";
import { bucketTradesByESTPeriod } from "@/lib/timeAnalytics";
import { SessionScorecard } from "@/components/charts/SessionScorecard";
import { SetupVsSetupCard } from "@/components/SetupVsSetupCard";
import { LoadingPlaceholder } from "@/components/LoadingPlaceholder";
import { MetricWithHelp, MIN_TRADES_RELIABLE, MIN_TRADES_RISK } from "@/components/MetricWithHelp";
import Link from "next/link";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
const ALL_SETUP = "ALL";

function formatPercentFromPercent(value: number | null | undefined) {
    if (value === null || value === undefined) return "—";
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "—";
    return `${Math.round(numeric)}%`;
}

function formatPercentFromFraction(value: number | null | undefined) {
    if (value === null || value === undefined) return "—";
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "—";
    return `${Math.round(numeric * 100)}%`;
}

/** Win rate as 0–100. Returns Tailwind classes: green ≥60%, amber 40–59%, red <40%. */
function winRateColorClass(winRatePercent: number | null | undefined): string {
    if (winRatePercent == null || !Number.isFinite(winRatePercent)) return "text-foreground";
    if (winRatePercent >= 60) return "text-success";
    if (winRatePercent >= 40) return "text-amber-600 dark:text-amber-400";
    return "text-destructive";
}

async function getErrorMessage(res: Response) {
    try {
        const data = await res.json();
        if (data?.detail && Array.isArray(data.detail)) {
            return data.detail.map((error: any) => error.msg).join(", ");
        }
        if (typeof data?.detail === "string") return data.detail;
        return JSON.stringify(data);
    } catch {
        return `HTTP error: ${res.status}`;
    }
}

async function loadTrades(params: Record<string, string> = {}) {
    const qs = new URLSearchParams(params).toString();
    const url = `${API_BASE_URL}/trades${qs ? `?${qs}` : ""}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
        throw new Error(await getErrorMessage(res));
    }
    return (await res.json()) as Trade[];
}

async function loadStats(activeSetup: string | null, params: Record<string, string> = {}) {
    const search = new URLSearchParams(params);
    if (activeSetup && activeSetup !== "ALL") {
        search.set("setup", activeSetup);
    }
    const qs = search.toString();
    const url = `${API_BASE_URL}/stats${qs ? `?${qs}` : ""}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
        throw new Error(await getErrorMessage(res));
    }
    return (await res.json()) as Stats;
}

export type RiskMetrics = {
    risk_of_ruin_pct: number | null;
    expectancy_per_trade: number | null;
    expectancy_over_1000: number | null;
    payoff_ratio: number | null;
    std_dev_pnl: number | null;
    mean_pnl: number | null;
    consistency_score: number | null;
    win_rate: number | null;
    loss_rate: number | null;
    total_trades: number;
};

async function loadRiskMetrics(params: Record<string, string> = {}, riskFraction = 0.01) {
    const search = new URLSearchParams(params);
    search.set("risk_fraction", String(riskFraction));
    const qs = search.toString();
    const url = `${API_BASE_URL}/analytics/risk-metrics${qs ? `?${qs}` : ""}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
        throw new Error(await getErrorMessage(res));
    }
    return (await res.json()) as RiskMetrics;
}

export default function AnalyticsPage() {
    const { queryParams, startDate, endDate } = useDateRange();
    const params = queryParams();
    const [trades, setTrades] = useState<Trade[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [setupFilter, setSetupFilter] = useState<string>("ALL");
    const [compareSetup, setCompareSetup] = useState<string>("ALL");
    const [riskMetrics, setRiskMetrics] = useState<RiskMetrics | null>(null);

    const setupTags = useMemo(() => {
        const set = new Set<string>();
        for (const t of trades) {
            const setup = (t.setup ?? "").trim();
            if (setup) set.add(setup);
        }
        return [ALL_SETUP, ...Array.from(set).sort((a, b) => a.localeCompare(b))];
    }, [trades]);
    
    const setupRows = useMemo(() => calculateSetupRows(trades), [trades]);
    const estPeriodBuckets = useMemo(() => bucketTradesByESTPeriod(trades), [trades]);
    const globalStreakStats = useMemo(() => computeStreakStats(trades), [trades]);
    const filteredTrades = useMemo(
        () =>
            trades.filter((t) =>
                setupFilter === ALL_SETUP ? true : (t.setup ?? "").trim() === setupFilter
            ),
        [trades, setupFilter]
    );
    const outcomeCounts = useMemo(() => {
        return {
            wins: filteredTrades.filter((t) => t.result === "win").length,
            losses: filteredTrades.filter((t) => t.result === "loss").length,
            breakevens: filteredTrades.filter((t) => t.result === "break-even").length,
        };
    }, [filteredTrades]);
    const setupStreakStats = useMemo(
        () => computeStreakStats(filteredTrades),
        [filteredTrades]
    );
    const compareStreakStats = useMemo(
        () =>
            computeStreakStats(
                trades.filter((t) =>
                    compareSetup === ALL_SETUP ? true : (t.setup ?? "").trim() === compareSetup
                )
            ),
        [trades, compareSetup]
    );
    const insights = useMemo(
      () =>
        generateInsights({
          stats,
          setupRows,
          streakRows: globalStreakStats,
        }),
      [stats, setupRows, globalStreakStats]
    );
    const performanceSummary = useMemo(
      () => getPerformanceSummary(stats, setupRows, insights),
      [stats, setupRows, insights]
    );
    const insufficientTradesForInsights =
      filteredTrades.length > 0 && filteredTrades.length < MIN_TRADES_RELIABLE;
    const topInsightAction = insights.length > 0 ? insights[0].action : null;
    const baselineWinRate = stats && Number.isFinite(stats.win_rate) ? stats.win_rate : 0;
    const statsRatesInvalid = useMemo(() => {
        if (!stats) return false;
        return !Number.isFinite(stats.win_rate) || !Number.isFinite(stats.break_even_rate);
    }, [stats]);
    const dateRangeLabel = useMemo(() => {
        if (trades.length === 0) return "—";
        const dates = trades.map((t) => new Date(t.timestamp).getTime());
        const min = new Date(Math.min(...dates));
        const max = new Date(Math.max(...dates));
        const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
        return min.getTime() === max.getTime() ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
    }, [trades]);

    /** One-line takeaway for the "Performance after prior outcome" table when sample sizes are sufficient. */
    const priorOutcomeTakeaway = useMemo(() => {
        const afterLoss = setupStreakStats.find((r) => r.prior === "loss");
        const afterWin = setupStreakStats.find((r) => r.prior === "win");
        if (!afterLoss || !afterWin || afterLoss.trades < 5 || afterWin.trades < 5) return null;
        const drop = (afterWin.win_rate - afterLoss.win_rate) * 100;
        if (drop >= 15) return "Watch out: win rate drops after a loss (tilt risk).";
        if (drop <= -15) return "You perform better after a loss than after a win in this filter.";
        return "You perform about the same after a win or loss; no strong tilt signal.";
    }, [setupStreakStats]);

    /** Best trading period (EST) for What stands out — period with highest win rate, min 3 trades, excluding Other. */
    const bestEstPeriodLine = useMemo(() => {
        const best = estPeriodBuckets
            .filter((b) => b.period !== "Other" && b.trades >= MIN_TRADES_RELIABLE)
            .sort((a, b) => b.win_rate - a.win_rate)[0];
        if (!best) return null;
        return `Best period (EST): ${best.period} (${Math.round(best.win_rate * 100)}%, ${best.trades} trades)`;
    }, [estPeriodBuckets]);

    /** W–L ratio for What stands out. */
    const winLossRatioLine = useMemo(() => {
        const w = stats?.wins ?? 0;
        const l = stats?.losses ?? 0;
        if (w + l === 0) return null;
        if (l === 0) return `W–L ratio: ${w} wins, 0 losses`;
        const ratio = (w / l).toFixed(1);
        return `W–L ratio: ${ratio} (${w}W–${l}L)`;
    }, [stats?.wins, stats?.losses]);

    async function refresh() {
        setLoading(true);
        setError(null);
        try {
            const [tradesData, statsData, riskData] = await Promise.all([
                loadTrades(params),
                loadStats(setupFilter, params),
                loadRiskMetrics(params).catch(() => null),
            ]);
            setTrades(tradesData);
            setStats(statsData);
            setRiskMetrics(riskData);
        } catch (e) {
            setError(e instanceof Error ? e.message : "An unknown error occurred");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        refresh();
    }, [startDate, endDate, setupFilter]);

    async function onSelectSetup(next: string) {
        const nextFilter = next || ALL_SETUP;
        setSetupFilter(nextFilter);
        setLoading(true);
        setError(null);
        try {
            const statsData = await loadStats(nextFilter, params);
            setStats(statsData);
        } catch (e) {
            setError(e instanceof Error ? e.message : "An unknown error occurred");
        } finally {
            setLoading(false);
        }
    }

    function onSelectCompareSetup(next: string) {
        const nextFilter = next || ALL_SETUP;
        setCompareSetup(nextFilter);
    }

    const initialLoad = loading && trades.length === 0 && !error;

    return (
        <PageContainer>
            <div className="space-y-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
                  <p className="text-sm text-muted-foreground">
                    Clear performance signals from your trade history.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <DateRangePicker />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    className="print:hidden gap-2"
                    aria-label="Print report"
                  >
                    <Printer className="size-4" aria-hidden />
                    Print report
                  </Button>
                  <Button variant="glass" onClick={refresh} disabled={loading}>
                    {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                    {loading ? "Refreshing..." : "Refresh"}
                  </Button>
                </div>
              </div>
        
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 border-destructive/50 text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setError(null);
                      refresh();
                    }}
                  >
                    Retry
                  </Button>
                </Alert>
              )}

              {initialLoad && (
                <LoadingPlaceholder message="Loading analytics…" />
              )}

              {!initialLoad && (
              <>
              {statsRatesInvalid && (
                <Alert>
                  <AlertDescription>
                    Some percentage values could not be calculated. Try refreshing or log a few
                    more trades to improve the accuracy of these stats.
                  </AlertDescription>
                </Alert>
              )}

              {trades.length > 0 && trades.length < MIN_TRADES_RELIABLE && (
                <Alert className="border-amber-500/50 bg-amber-500/10">
                  <AlertDescription>
                    Need at least {MIN_TRADES_RELIABLE} trades for reliable analytics. You have {trades.length}. Try &quot;All time&quot; above, or{" "}
                    <Link href="/" className="font-medium text-primary underline underline-offset-2">
                      go to Dashboard
                    </Link>{" "}
                    to log trades.
                  </AlertDescription>
                </Alert>
              )}
        
              {/* 1. Top-line performance */}
              <Card>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Stats</CardTitle>
                  <Select
                    value={setupFilter}
                    onChange={(event) => onSelectSetup(event.target.value)}
                    aria-label="Stats setup selection"
                    className="sm:w-48"
                    disabled={loading}
                  >
                    {setupTags.map((tag) => (
                      <option key={`stats-${tag}`} value={tag}>
                        {tag === ALL_SETUP ? "All" : tag}
                      </option>
                    ))}
                  </Select>
                </CardHeader>
                <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  <MetricWithHelp label="Total trades" value={stats?.total_trades ?? "—"} />
                  <MetricWithHelp
                    label="Wins"
                    value={stats?.wins ?? "—"}
                    valueClassName="text-success money-value"
                  />
                  <MetricWithHelp
                    label="Losses"
                    value={stats?.losses ?? "—"}
                    valueClassName="text-destructive money-value"
                  />
                  <MetricWithHelp
                    label="Win rate"
                    value={formatPercentFromPercent(stats?.win_rate)}
                    valueClassName={`money-value ${winRateColorClass(stats?.win_rate ?? null)}`}
                    lowData={filteredTrades.length > 0 && filteredTrades.length < MIN_TRADES_RELIABLE}
                  />
                  <MetricWithHelp
                    label="Breakeven rate"
                    value={formatPercentFromPercent(stats?.break_even_rate)}
                    valueClassName="text-muted-foreground money-value"
                    lowData={filteredTrades.length > 0 && filteredTrades.length < MIN_TRADES_RELIABLE}
                  />
                </CardContent>
              </Card>

              {/* Risk metrics: RoR, Expectancy, Consistency — only meaningful with enough trades */}
              {riskMetrics && (
                <Card>
                  <CardHeader>
                    <CardTitle>Risk metrics</CardTitle>
                    <p className="text-xs text-muted-foreground font-normal">
                      1% risk per trade. Reliable after enough trades.
                    </p>
                    {riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK && (
                      <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
                        Need 20+ trades in range. You have {riskMetrics.total_trades}.
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <MetricWithHelp
                      label="Risk of Ruin (1%)"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.risk_of_ruin_pct != null
                        ? `${riskMetrics.risk_of_ruin_pct.toFixed(1)}%`
                        : "—"}
                      help="Chance of ruin at this risk."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                      valueClassName="money-value"
                    />
                    <MetricWithHelp
                      label="Expectancy per trade"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.expectancy_per_trade != null
                        ? `${riskMetrics.expectancy_per_trade >= 0 ? "+" : ""}${riskMetrics.expectancy_per_trade.toFixed(2)}`
                        : "—"}
                      help="Edge per trade (R)."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                      valueClassName="money-value"
                    />
                    <MetricWithHelp
                      label="Expectancy (1,000 trades)"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.expectancy_over_1000 != null
                        ? `${riskMetrics.expectancy_over_1000 >= 0 ? "+" : ""}${riskMetrics.expectancy_over_1000.toFixed(2)}`
                        : "—"}
                      help="Projected result over 1,000 trades (R)."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                      valueClassName="money-value"
                    />
                    <MetricWithHelp
                      label="Payoff ratio (R)"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.payoff_ratio != null
                        ? riskMetrics.payoff_ratio.toFixed(2)
                        : "—"}
                      help="Win size vs loss size."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                    />
                    <MetricWithHelp
                      label="Std dev PnL"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.std_dev_pnl != null
                        ? riskMetrics.std_dev_pnl.toFixed(2)
                        : "—"}
                      help="Result swing."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                    />
                    <MetricWithHelp
                      label="Consistency score"
                      value={riskMetrics.total_trades >= MIN_TRADES_RISK && riskMetrics.consistency_score != null
                        ? `${riskMetrics.consistency_score}/100`
                        : "—"}
                      help="Steadiness 0–100."
                      lowData={riskMetrics.total_trades > 0 && riskMetrics.total_trades < MIN_TRADES_RISK}
                    />
                  </CardContent>
                </Card>
              )}

              {/* This week's rule – prominent card right under Stats */}
              <Card className="border-primary/30 bg-primary/5">
                <CardContent className="py-4">
                  <p className="text-sm">
                    <span className="font-semibold text-foreground">This week&apos;s rule: </span>
                    <span className="text-muted-foreground">
                      {topInsightAction ?? "Add more trades to get your rule."}
                    </span>
                  </p>
                </CardContent>
              </Card>

              {/* 2. What stands out */}
              <Card className="border-success/50 ring-1 ring-success/25 bg-success/5">
                <CardHeader>
                  <CardTitle className="text-success">What stands out</CardTitle>
                  <p className="text-xs text-muted-foreground font-normal">
                    {filteredTrades.length} trade{filteredTrades.length === 1 ? "" : "s"} in range.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!insufficientTradesForInsights && performanceSummary && (
                    <>
                      <div className="rounded-lg border border-success/40 bg-success/10 p-4">
                        <p className="text-base font-semibold text-foreground">
                          Performance at a glance
                        </p>
                        <p className="mt-1 text-base font-semibold font-mono tabular-nums text-foreground">
                          {performanceSummary.keyNumbers}
                        </p>
                        {bestEstPeriodLine && (
                          <p className="mt-1 text-sm text-foreground">
                            {bestEstPeriodLine}
                          </p>
                        )}
                        {winLossRatioLine && (
                          <p className="mt-1 text-sm font-mono tabular-nums text-foreground">
                            {winLossRatioLine}
                          </p>
                        )}
                        {performanceSummary.summary && (
                          <p className="mt-2 text-sm text-amber-600 dark:text-amber-400">
                            {performanceSummary.summary}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                  {insufficientTradesForInsights ? (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
                      Need at least {MIN_TRADES_RELIABLE} trades in the selected range for standout insights. You have {filteredTrades.length}.
                    </div>
                  ) : insights.length === 0 && !performanceSummary ? (
                    <div className="text-sm text-muted-foreground">
                      Add more trades for insights.
                    </div>
                  ) : insights.length > 0 ? (
                    <>
                      <p className="text-sm font-semibold text-foreground">Insights</p>
                      <div className="space-y-3">
                        {insights.map((item, i) => (
                          <div key={i} className="rounded-lg border border-border bg-muted/30 p-4 space-y-1">
                            <div className="font-semibold text-foreground">{item.title}</div>
                            <p className="text-sm text-muted-foreground">{item.explanation}</p>
                            <p className="text-sm font-medium text-primary">Action: {item.action}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}
                </CardContent>
              </Card>

              {/* Visuals first: Outcome, Baseline, Data coverage */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle>Baseline results</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 sm:grid-cols-2">
                    <div className="text-sm">
                      <div className="text-muted-foreground">Total trades</div>
                      <div className="text-xl font-semibold font-mono tabular-nums">{stats?.total_trades ?? "—"}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Win rate</div>
                      <div className={`text-xl font-semibold font-mono tabular-nums ${winRateColorClass(stats?.win_rate ?? null)}`}>
                        {formatPercentFromPercent(stats?.win_rate)}
                      </div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Losses</div>
                      <div className="text-xl font-semibold font-mono tabular-nums text-destructive">{stats?.losses ?? "—"}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Breakevens</div>
                      <div className="text-xl font-semibold font-mono tabular-nums text-muted-foreground">
                        {stats ? outcomeCounts.breakevens : "—"}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <OutcomeDonut
                  wins={outcomeCounts.wins}
                  losses={outcomeCounts.losses}
                  breakevens={outcomeCounts.breakevens}
                />

                <Card>
                  <CardHeader>
                    <CardTitle>Data coverage</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2">
                    <div className="text-sm">
                      <div className="text-muted-foreground">Setups tracked</div>
                      <div className="text-xl font-semibold font-mono tabular-nums">{setupRows.length}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Active filter</div>
                      <div className="text-xl font-semibold font-mono">
                        {setupFilter === ALL_SETUP ? "All" : setupFilter}
                      </div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Trades in view</div>
                      <div className="text-xl font-semibold font-mono tabular-nums">{filteredTrades.length}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Date range</div>
                      <div className="font-mono text-sm tabular-nums">{dateRangeLabel}</div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <SessionScorecard buckets={estPeriodBuckets} totalTrades={trades.length} />
                <SetupRankingCard rows={setupRows} />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Setup breakdown</CardTitle>
                  {setupRows.some((r) => r.total_trades < MIN_TRADES_RELIABLE) && (
                    <p className="text-xs text-muted-foreground font-normal">
                      Low sample: win % shown with counts.
                    </p>
                  )}
                </CardHeader>
                <CardContent className="min-h-[240px]">
                  {setupRows.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      No setups found yet. Add a setup when logging trades to populate this table.
                    </div>
                  ) : (
                    <Table>
                      <TableHeader className="bg-muted">
                        <TableRow>
                          <TableHead className="text-muted-foreground">Setup</TableHead>
                          <TableHead className="text-right text-muted-foreground">Total</TableHead>
                          <TableHead className="text-right text-muted-foreground">W</TableHead>
                          <TableHead className="text-right text-muted-foreground">L</TableHead>
                          <TableHead className="text-right text-muted-foreground">BE</TableHead>
                          <TableHead className="text-right text-muted-foreground">Win %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {setupRows.map((r) => {
                          const lowSample = r.total_trades < MIN_TRADES_RELIABLE;
                          const winPct = formatPercentFromFraction(r.win_rate);
                          const winPctWithContext = lowSample ? `${winPct} (${r.wins}/${r.total_trades})` : winPct;
                          return (
                            <TableRow key={r.setup}>
                              <TableCell className="font-medium">{r.setup}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{r.total_trades}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-success">{r.wins}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-destructive">{r.losses}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-muted-foreground">{r.breakevens}</TableCell>
                              <TableCell className={`text-right font-mono tabular-nums ${winRateColorClass(r.win_rate != null ? r.win_rate * 100 : null)}`}>
                                {winPctWithContext}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* Performance after prior outcome – moved below visuals */}
              <Card>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <CardTitle>Performance after prior outcome</CardTitle>
                    <p className="text-sm text-muted-foreground font-normal">
                      Overall win rate <span className="font-semibold tabular-nums text-foreground">{Math.round(baselineWinRate)}%</span>. Rows: next-trade win rate after each outcome vs overall.
                    </p>
                  </div>
                  <Select
                    value={setupFilter}
                    onChange={(event) => onSelectSetup(event.target.value)}
                    aria-label="Setup selection"
                    className="sm:w-48"
                    disabled={loading}
                  >
                    {setupTags.map((tag) => (
                      <option key={`streak-${tag}`} value={tag}>
                        {tag === ALL_SETUP ? "All" : tag}
                      </option>
                    ))}
                  </Select>
                </CardHeader>
                <CardContent className="min-h-[240px]">
                  {priorOutcomeTakeaway && (
                    <p className="mb-4 text-sm font-medium text-foreground">{priorOutcomeTakeaway}</p>
                  )}
                  {setupStreakStats.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      Not enough resolved outcomes yet. Mark trades as win/loss/breakeven to see streaks.
                    </div>
                  ) : (
                    <Table>
                      <TableHeader className="bg-muted">
                        <TableRow>
                          <TableHead className="text-muted-foreground">Prior outcome</TableHead>
                          <TableHead className="text-right text-muted-foreground">Next-trade win rate</TableHead>
                          <TableHead className="text-right text-muted-foreground">
                            Vs overall ({Math.round(baselineWinRate)}%)
                          </TableHead>
                          <TableHead className="text-right text-muted-foreground">Sample size</TableHead>
                          <TableHead className="text-left text-muted-foreground">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {setupStreakStats.map((row) => {
                          const label =
                            row.prior === "win"
                              ? "After Win"
                              : row.prior === "loss"
                              ? "After Loss"
                              : row.prior === "breakeven"
                              ? "After Breakeven"
                              : "First Trade";
                          const labelColor =
                            row.prior === "win"
                              ? "text-success"
                              : row.prior === "loss"
                              ? "text-destructive"
                              : row.prior === "breakeven"
                              ? "text-muted-foreground"
                              : "text-foreground";
                          const winRatePct = row.win_rate * 100;
                          const deltaPct = winRatePct - baselineWinRate;
                          const deltaStr = deltaPct >= 0 ? `+${Math.round(deltaPct)}%` : `${Math.round(deltaPct)}%`;
                          const deltaColor = deltaPct > 0 ? "text-success" : deltaPct < 0 ? "text-destructive" : "text-muted-foreground";
                          const lowSample = row.trades < 5;
                          const meaningfulDelta = 5;
                          const showBelowAverage = !lowSample && deltaPct <= -meaningfulDelta;
                          const showAboveAverage = !lowSample && deltaPct >= meaningfulDelta;
                          return (
                            <TableRow key={row.prior}>
                              <TableCell className={`font-medium ${labelColor}`}>{label}</TableCell>
                              <TableCell className={`text-right font-mono tabular-nums ${winRateColorClass(winRatePct)}`}>
                                {formatPercentFromFraction(row.win_rate)}
                              </TableCell>
                              <TableCell className={`text-right font-mono tabular-nums ${lowSample ? "text-muted-foreground" : deltaColor}`}>
                                {lowSample ? "Log more trades" : deltaStr}
                              </TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{row.trades}</TableCell>
                              <TableCell className="flex flex-wrap gap-1">
                                {showBelowAverage && (
                                  <span className="inline-flex items-center rounded-md bg-destructive/20 px-2 py-0.5 text-xs font-medium text-destructive">
                                    Below your average
                                  </span>
                                )}
                                {showAboveAverage && (
                                  <span className="inline-flex items-center rounded-md bg-success/20 px-2 py-0.5 text-xs font-medium text-success">
                                    Above your average
                                  </span>
                                )}
                                {lowSample && (
                                  <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                    Log more trades
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                  <details className="mt-4 rounded-md border border-border/60 bg-muted/30 p-3">
                    <summary className="cursor-pointer text-sm font-medium text-foreground">
                      How to read this
                    </summary>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Each row is the next trade after a win, loss, or breakeven. The table shows whether you perform better or worse after each outcome. When sample size is small, log more trades for reliable signals.
                    </p>
                  </details>
                </CardContent>
              </Card>

              {/* Snapshot + Weekly summary (Weekly wider) */}
              <div className="grid gap-4 grid-cols-1 md:grid-cols-[1fr_2fr]">
                <Card>
                  <CardHeader>
                    <CardTitle>Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2">
                    <div className="text-sm">
                      <div className="text-muted-foreground">Total trades</div>
                      <div className="text-xl font-semibold font-mono tabular-nums">{stats?.total_trades ?? "—"}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Win rate</div>
                      <div className={`text-xl font-semibold font-mono tabular-nums ${winRateColorClass(stats?.win_rate ?? null)}`}>
                        {formatPercentFromPercent(stats?.win_rate)}
                      </div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Wins</div>
                      <div className="text-xl font-semibold font-mono tabular-nums text-success">{stats?.wins ?? "—"}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Losses</div>
                      <div className="text-xl font-semibold font-mono tabular-nums text-destructive">{stats?.losses ?? "—"}</div>
                    </div>
                    <div className="text-sm">
                      <div className="text-muted-foreground">Breakevens</div>
                      <div className="text-xl font-semibold font-mono tabular-nums text-muted-foreground">
                        {stats ? outcomeCounts.breakevens : "—"}
                      </div>
                    </div>
                    {setupRows.length > 0 && (
                      <>
                        <div className="text-sm sm:col-span-2">
                          <div className="text-muted-foreground">Best setup</div>
                          <div className="font-mono text-sm text-success">
                            {setupRows.filter((r) => r.total_trades >= 3).sort((a, b) => b.win_rate - a.win_rate)[0]?.setup ?? "—"}
                          </div>
                        </div>
                        <div className="text-sm sm:col-span-2">
                          <div className="text-muted-foreground">Worst setup (min 3)</div>
                          <div className="font-mono text-sm text-destructive">
                            {setupRows.filter((r) => r.total_trades >= 3).sort((a, b) => a.win_rate - b.win_rate)[0]?.setup ?? "—"}
                          </div>
                        </div>
                      </>
                    )}
                    <div className="text-sm sm:col-span-2">
                      <div className="text-muted-foreground">Date range</div>
                      <div className="font-mono text-sm tabular-nums">{dateRangeLabel}</div>
                    </div>
                  </CardContent>
                </Card>
                <WeeklySummaryCard />
              </div>

              {/* Deep dive – compare another setup */}
              <Card>
                  <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <CardTitle>
                      Performance After Prior Outcome ({compareSetup === ALL_SETUP ? "All" : compareSetup})
                    </CardTitle>
                    <Select
                      value={compareSetup}
                      onChange={(event) => onSelectCompareSetup(event.target.value)}
                      aria-label="Compare setup selection"
                      className="sm:w-48"
                      disabled={loading}
                    >
                      {setupTags.map((tag) => (
                        <option key={`table-compare-${tag}`} value={tag}>
                          {tag === ALL_SETUP ? "All" : tag}
                        </option>
                      ))}
                    </Select>
                  </CardHeader>
                  <CardContent>
                    {compareStreakStats.length === 0 ? (
                      <div className="text-sm text-muted-foreground">
                        Not enough resolved outcomes yet. Mark trades as win/loss/breakeven to compare streaks.
                      </div>
                    ) : (
                      <Table>
                        <TableHeader className="bg-muted">
                          <TableRow>
                            <TableHead className="text-muted-foreground">Prior Outcome</TableHead>
                            <TableHead className="text-right text-muted-foreground">Trades</TableHead>
                            <TableHead className="text-right text-muted-foreground">Win %</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {compareStreakStats.map((row) => {
                            const label =
                              row.prior === "win"
                                ? "After Win"
                                : row.prior === "loss"
                                ? "After Loss"
                                : row.prior === "breakeven"
                                ? "After Breakeven"
                                : "First Trade";
                            const labelColor =
                              row.prior === "win"
                                ? "text-success"
                                : row.prior === "loss"
                                ? "text-destructive"
                                : row.prior === "breakeven"
                                ? "text-muted-foreground"
                                : "text-foreground";
                            const winRatePct = row.win_rate != null ? row.win_rate * 100 : null;
                            return (
                              <TableRow key={row.prior}>
                                <TableCell className={`font-medium ${labelColor}`}>{label}</TableCell>
                                <TableCell className="text-right font-mono tabular-nums">{row.trades}</TableCell>
                                <TableCell className={`text-right font-mono tabular-nums ${winRateColorClass(winRatePct)}`}>
                                  {formatPercentFromFraction(row.win_rate)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>

              <SetupVsSetupCard setupRows={setupRows} setupTags={setupTags} />
              </>
              )}
            </div>
        </PageContainer>
    );
}
