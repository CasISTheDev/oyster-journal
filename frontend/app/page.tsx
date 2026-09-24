"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X, Printer } from "lucide-react";

import { API_BASE_URL } from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { StatCard } from "@/components/StatCard";
import { TradeForm } from "@/components/TradeForm";
import { TradeList } from "@/components/TradeList";
import { PerformanceGauge } from "@/components/PerformanceGauge";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useDateRange, formatRangeShort } from "@/contexts/DateRangeContext";
import { computeEquityCurve } from "@/lib/equityCurve";
import { computeProgress } from "@/lib/progress";
import { computeWinStreaks } from "@/lib/winStreaks";
import { getMilestoneReached, MILESTONE_LABELS, CELEBRATION_MILESTONES } from "@/lib/milestones";
import confetti from "canvas-confetti";
import { EquityCurveChart } from "@/components/charts/EquityCurveChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Trade, Stats } from "@/types/trade";
import Link from "next/link";
import { LoadingPlaceholder } from "@/components/LoadingPlaceholder";


async function getErrorMessage(res: Response) {
  try {
    const data = await res.json();
    
    if (data?.detail && Array.isArray(data.detail)) {
      return data.detail
        .map((error: any) => error.msg)
        .join(", ");
    }
    
    if (typeof data?.detail === "string") return data.detail;
    return JSON.stringify(data);
  } catch {
    return `HTTP error: ${res.status}`;
  }
}
  
export default function Home() {
  const { queryParams, startDate, endDate } = useDateRange();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupFilter, setSetupFilter] = useState<string>("ALL");
  const [dismissedSetups, setDismissedSetups] = useState<Set<string>>(new Set());

  // Derived data
  const availableSetups = Array.from(
    new Set(
      trades
        .map((trade) => trade.setup)
        .filter((setup): setup is string => !!setup && setup.trim().length > 0)
    )
  ).sort();
  const MAX_VISIBLE_SETUPS = 5;
  const visibleSetups = availableSetups
    .filter((s) => !dismissedSetups.has(s))
    .slice(0, MAX_VISIBLE_SETUPS);
  const filteredTrades =
    setupFilter === "ALL"
      ? trades
      : trades.filter((trade) => trade.setup === setupFilter);

  const equityCurve = useMemo(
    () => computeEquityCurve(filteredTrades),
    [filteredTrades]
  );
  const progress = useMemo(() => computeProgress(trades), [trades]);
  const winStreaks = useMemo(() => computeWinStreaks(trades), [trades]);
  const milestone = useMemo(
    () => getMilestoneReached(trades.length, progress.setupsWithEnoughData),
    [trades.length, progress.setupsWithEnoughData]
  );

  useEffect(() => {
    if (typeof window === "undefined" || trades.length === 0) return;
    const key = "oyster_celebration_done";
    let done: number[];
    try {
      const raw = localStorage.getItem(key);
      done = raw ? raw.split(",").map(Number).filter(Number.isFinite) : [];
    } catch {
      done = [];
    }
    const total = trades.length;
    for (const threshold of CELEBRATION_MILESTONES) {
      if (total >= threshold && !done.includes(threshold)) {
        done = [...done, threshold].sort((a, b) => a - b);
        try {
          localStorage.setItem(key, done.join(","));
        } catch {}
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
        setTimeout(() => {
          confetti({
            particleCount: 40,
          });
        }, 200);
        break;
      }
    }
  }, [trades.length]);

  // Handlers
  function onselectsetup(next: string | null) {
    setSetupFilter(next ?? "ALL");
  }

  function dismissSetup(setup: string, e: React.MouseEvent) {
    e.stopPropagation();
    setDismissedSetups((prev) => new Set(prev).add(setup));
    if (setupFilter === setup) setSetupFilter("ALL");
  }

  function clearDismissedSetups() {
    setDismissedSetups(new Set());
  }

  const params = queryParams();

  async function loadTrades(): Promise<Trade[]> {
    try {
      const qs = new URLSearchParams(params).toString();
      const url = `${API_BASE_URL}/trades${qs ? `?${qs}` : ""}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(await getErrorMessage(res));
      }
      const json = await res.json();
      return json as Trade[];
    } catch (e) {
      setError(e instanceof Error ? e.message : "An unknown error occurred");
      return [];
    }
  }

  async function loadStats(activeSetup: string | null) {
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

  async function refreshDashboard(activeSetup: string | null = setupFilter) {
    setLoading(true);
    setError(null);
    try {
      const [tradesData, statsData] = await Promise.all([
        loadTrades(),
        loadStats(activeSetup),
      ]);
      setTrades(tradesData);
      setStats(statsData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "An unknown error occurred");
    } finally {
      setLoading(false);
    }
  }

  async function createTrade(
    payload: Omit<Trade, "id" | "timestamp" | "result"> & { result?: Trade["result"] },
    screenshotFile?: File | null
  ) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/trades`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          timestamp: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(await getErrorMessage(res));
      }
      const created = (await res.json()) as Trade;
      if (screenshotFile) {
        const form = new FormData();
        form.append("file", screenshotFile);
        const uploadRes = await fetch(
          `${API_BASE_URL}/trades/${created.id}/attachment`,
          { method: "POST", body: form }
        );
        if (!uploadRes.ok) {
          setError(await getErrorMessage(uploadRes));
        }
      }
      await refreshDashboard();
    } catch (e) {
      setError(e instanceof Error ? e.message : "An unknown error occurred");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([loadTrades(), loadStats(setupFilter)])
      .then(([tradesData, statsData]) => {
        setTrades(tradesData);
        setStats(statsData);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "An unknown error occurred")
      )
      .finally(() => setLoading(false));
  }, [startDate, endDate, setupFilter]);

  const noTrades = trades.length === 0;
  const fewTrades = trades.length >= 1 && trades.length <= 2;
  const initialLoad = loading && trades.length === 0 && !error;

  return (
    <PageContainer>
      <div className="space-y-8">
        {error && (
          <div>
            <Alert variant="destructive">
              <AlertTitle>Error</AlertTitle>
              <AlertDescription className="whitespace-pre-wrap">
                {error}
              </AlertDescription>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 border-destructive/50 text-destructive hover:bg-destructive/10"
                onClick={() => {
                  setError(null);
                  refreshDashboard(setupFilter);
                }}
              >
                Retry
              </Button>
            </Alert>
          </div>
        )}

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
        </div>

        {initialLoad && (
          <LoadingPlaceholder message="Loading dashboard…" />
        )}

        {initialLoad ? null : !noTrades && (
          <div>
            <Card className="bg-muted/30">
              <CardContent className="flex flex-wrap items-center gap-6 py-4">
                <span className="text-sm font-medium text-foreground">
                  {progress.tradesThisWeek} {progress.tradesThisWeek === 1 ? "trade" : "trades"} this week
                </span>
                <span className="text-sm text-muted-foreground">
                  {winStreaks.current > 0 && (
                    <>Current win streak: <span className="font-medium text-foreground">{winStreaks.current}</span> · </>
                  )}
                  Best win streak: <span className="font-medium text-foreground">{winStreaks.best}</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  {progress.setupsWithEnoughData} {progress.setupsWithEnoughData === 1 ? "setup" : "setups"} with enough data
                </span>
                {progress.weeklySummaryReady ? (
                  <Link href="/analytics" className="text-sm font-medium text-primary underline underline-offset-2">
                    Weekly summary ready →
                  </Link>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    Log 5+ trades this week for weekly summary
                  </span>
                )}
                {milestone && (
                  <span className="inline-flex animate-pulse items-center gap-1 rounded-md bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400 ring-1 ring-amber-500/30">
                    ✓ {MILESTONE_LABELS[milestone]}
                  </span>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {!initialLoad && noTrades && (
          <div>
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                <h2 className="text-2xl font-semibold tracking-tight">
                  Find your edge in your own trades
                </h2>
                <p className="text-muted-foreground max-w-md">
                  Log. Review. Improve. No signals, no predictions.
                </p>
                <p className="text-sm text-muted-foreground max-w-md">
                  Your edge comes from logging, then reviewing.
                </p>
                <Button asChild size="lg">
                  <a href="#add-trade">Log your first trade</a>
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {!initialLoad && !noTrades && (
        <>
        {/* Top row: Stats + Controls */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Your stats</CardTitle>
              <p className="text-sm text-muted-foreground font-normal">
                {fewTrades
                  ? `${filteredTrades.length} trade${filteredTrades.length === 1 ? "" : "s"}. Log more for setup breakdown.`
                  : `${filteredTrades.length} trades in ${formatRangeShort(startDate, endDate).toLowerCase()}${setupFilter !== "ALL" ? ` (${setupFilter})` : ""}.`}
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <StatCard title="Total Trades" value={stats?.total_trades ?? 0} />
              <StatCard
                title="Win Rate"
                value={`${Math.round(stats?.win_rate ?? 0)}%`}
                valueClassName="money-value"
                lowData={fewTrades}
              />
              <StatCard title="Wins" value={stats?.wins ?? 0} valueClassName="money-value" />
              <StatCard title="Losses" value={stats?.losses ?? 0} valueClassName="money-value" />
              <StatCard
                title="Break-Even Rate"
                value={`${Math.round(stats?.break_even_rate ?? 0)}%`}
                valueClassName="money-value"
                lowData={fewTrades}
              />
              {stats && Number.isFinite(stats.average_profit) && (() => {
                const avg = stats.average_profit;
                const total = stats.total_pnl != null && Number.isFinite(stats.total_pnl) ? stats.total_pnl : null;
                const useDollars = Math.abs(avg) >= 1000 || (total != null && Math.abs(total) >= 1000);
                const scale = useDollars ? 100 : 1;
                const displayAvg = avg / scale;
                const displayTotal = total != null ? total / scale : null;
                const fmt = (n: number) => (n % 1 !== 0 ? n.toFixed(2) : String(n));
                const fmtTotal = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
                return (
                <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/60 pt-3 mt-1">
                  <span className="text-xs text-muted-foreground">
                    Avg P/L{useDollars ? " ($)" : ""}:{" "}
                    <span className={`money-value ${displayAvg > 0 ? "text-success font-medium" : displayAvg < 0 ? "text-destructive font-medium" : "font-medium text-foreground"}`}>
                      {displayAvg > 0 ? "+" : ""}{fmt(displayAvg)}
                    </span>
                    {displayTotal != null && (
                      <>
                        {" · "}
                        Total P/L{useDollars ? " ($)" : ""}:{" "}
                        <span className={`money-value font-mono ${displayTotal > 0 ? "text-success font-medium" : displayTotal < 0 ? "text-destructive font-medium" : "font-medium text-foreground"}`}>
                          {displayTotal > 0 ? "+" : ""}{fmtTotal(displayTotal)}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    P&L = (exit − entry) × quantity. {useDollars ? "Shown in $ (÷100)." : "Same units as entry/exit."}
                  </span>
                </div>
                );
              })()}
              <div className="col-span-full border-t border-border/60 pt-4 mt-1">
                <PerformanceGauge
                  winRate={stats?.win_rate ?? 0}
                  filteredCount={filteredTrades.length}
                  averagePnl={stats?.average_profit ?? null}
                  minTradesReliable={5}
                  compact
                />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Filter by setup</CardTitle>
              <p className="text-sm text-muted-foreground font-normal">
                {filteredTrades.length} of {trades.length} trades.
              </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={setupFilter === "ALL" ? "secondary" : "outline"}
                  onClick={() => onselectsetup("ALL")}
                >
                  All Setups
                </Button>
                {visibleSetups.map((s) => (
                  <div
                    key={s}
                    className={`inline-flex items-center gap-1 rounded-md border ${setupFilter === s ? "border-primary/50 bg-secondary/50" : "border-border bg-transparent"}`}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 rounded-r-none px-2.5 font-normal"
                      onClick={() => onselectsetup(s)}
                    >
                      {s}
                    </Button>
                    <button
                      type="button"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      onClick={(e) => dismissSetup(s, e)}
                      aria-label={`Remove ${s} from filters`}
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              {dismissedSetups.size > 0 && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
                  onClick={clearDismissedSetups}
                >
                  Show hidden setups ({dismissedSetups.size})
                </button>
              )}
              <Button variant="glass" onClick={() => refreshDashboard(setupFilter)} disabled={loading} className="mt-1">
                {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                {loading ? "Loading..." : "Refresh list"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Equity curve - hide when no trades */}
        {!initialLoad && !noTrades && (
          <div>
            <EquityCurveChart data={equityCurve} totalTrades={filteredTrades.length} />
          </div>
        )}
        </>
        )}

        {/* Add a trade (full width) */}
        <div id="add-trade">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader>
              <CardTitle>Add a trade</CardTitle>
              <p className="text-sm text-muted-foreground font-normal">
                Symbol, direction, prices; setup and note optional.
              </p>
            </CardHeader>
            <CardContent>
              <TradeForm loading={loading} onCreate={createTrade} />
            </CardContent>
          </Card>
        </div>

        {/* Trade list */}
        <div>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Your trades</CardTitle>
              <p className="text-sm text-muted-foreground font-normal">
                All trades. Filter above for one setup.
              </p>
            </CardHeader>
            <CardContent>
              <TradeList trades={filteredTrades} />
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}