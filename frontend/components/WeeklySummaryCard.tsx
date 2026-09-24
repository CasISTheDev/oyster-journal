"use client";

import { useEffect, useMemo, useState } from "react";

import { API_BASE_URL } from "@/lib/api";
import type { WeeklySummary } from "@/types/weeklySummary";

import { Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { AINotice } from "@/components/AINotice";
import { ErrorBanner } from "@/components/ErrorBanner";

function daysUntil(value: string | number) {
  if (typeof value === "number" && Number.isFinite(value)) {
    const diffMs = Math.max(0, value * 1000);
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }
  const target = new Date(String(value)).getTime();
  const now = Date.now();
  const diffMs = Math.max(0, target - now);
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function WeeklySummaryCard() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldownDays, setCooldownDays] = useState<number | null>(null);
  const [usage, setUsage] = useState<{ limit: number; remaining: number; reset_at: string | null } | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);

  const confidencePct = useMemo(() => {
    if (!summary) return 0;
    return Math.round(summary.confidence * 100);
  }, [summary]);

  async function loadUsage() {
    try {
      const base = API_BASE_URL.replace(/\/+$/, "");
      const res = await fetch(`${base}/analytics/weekly-summary/usage`);
      if (!res.ok) throw new Error("Failed to load usage");
      setUsage(await res.json());
      setUsageError(null);
    } catch (e) {
      setUsageError(e instanceof Error ? e.message : "Unable to load usage");
    }
  }

  async function generate() {
    setLoading(true);
    setError(null);
    setCooldownDays(null);

    try {
      const base = API_BASE_URL.replace(/\/+$/, "");
      const url = `${base}/analytics/weekly-summary`;
      let res: Response;
      try {
        res = await fetch(url, { cache: "no-store" });
      } catch {
        setError("Unable to reach the backend. Is the API running?");
        return;
      }

      if (!res.ok) {
        let detail: any = null;
        try {
          detail = await res.json();
        } catch {}
        if (res.status === 429) {
          const retryAfter = detail?.detail?.retry_after ?? detail?.retry_after;
          if (retryAfter) setCooldownDays(daysUntil(retryAfter));
          setError("Weekly summary is on cooldown to keep costs controlled.");
        } else if (res.status === 400) {
          const baseMessage =
            detail?.detail?.message ??
            "Not enough trades for a meaningful weekly summary (min 5).";
          const found = detail?.detail?.found;
          const range = detail?.detail?.range;
          const rangeText =
            range?.start && range?.end
              ? ` Range: ${range.start} → ${range.end}.`
              : "";
          const foundText =
            typeof found === "number" ? ` Found: ${found}.` : "";
          setError(`${baseMessage}${foundText}${rangeText}`);
        } else {
          setError("Failed to generate weekly summary.");
        }
        return;
      }

      const data = (await res.json()) as WeeklySummary;
      setSummary(data);
      setOpen(true);
    } finally {
      setLoading(false);
      loadUsage();
    }
  }

  useEffect(() => {
    loadUsage();
  }, []);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Weekly Pattern Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/50 p-4">
            <div>
              <div className="text-sm font-semibold">Weekly Summary Usage</div>
              <div className="text-xs text-muted-foreground">
                Limit: 1 summary per cooldown window.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {usage ? (
                <>
                  <Badge variant="outline">
                    {usage.limit === -1 ? "Unlimited (Pro)" : `${usage.remaining} / ${usage.limit} remaining`}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {usage.remaining === 0 && usage.reset_at ? `Try again in ~${daysUntil(usage.reset_at)} day(s).` : ""}
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {usageError ?? "Loading usage..."}
                </span>
              )}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Behavioral reflection across the last 7 days. No signals. No predictions.
          </p>

          {error && (
            <ErrorBanner
              message={`${error}${cooldownDays !== null ? ` Available again in ~${cooldownDays} day(s).` : ""}`}
            />
          )}

          <Button
            variant="glass"
            onClick={generate}
            disabled={loading || (usage != null && usage.remaining === 0)}
            title={usage != null && usage.remaining === 0 ? "1 summary per week on free tier. Resets at shown time." : undefined}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            {loading ? "Generating..." : "Generate Weekly Summary"}
          </Button>

          {summary && (
            <div className="text-xs text-muted-foreground">
              Last generated: <span className="font-medium">{summary.week_range}</span>
            </div>
          )}

          <AINotice />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Weekly Pattern Summary</DialogTitle>
          </DialogHeader>

          {!summary ? (
            <div className="text-sm text-muted-foreground">No summary available.</div>
          ) : (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">{summary.week_range}</div>

              <div className="space-y-2">
                <div className="text-sm font-semibold">Confidence</div>
                <Progress value={confidencePct} />
                <div className="text-xs text-muted-foreground">{confidencePct}%</div>
              </div>

              <section className="space-y-2">
                <div className="text-sm font-semibold">Patterns</div>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {summary.patterns.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <div className="text-sm font-semibold">Strengths</div>
                {summary.strengths.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    None detected confidently this week.
                  </div>
                ) : (
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {summary.strengths.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-2">
                <div className="text-sm font-semibold">Leaks</div>
                {summary.leaks.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    None detected confidently this week.
                  </div>
                ) : (
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {summary.leaks.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                )}
              </section>

              {(summary.common_denominator ?? "").trim() && (
                <section className="space-y-2">
                  <div className="text-sm font-semibold">Common denominator</div>
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
                    {summary.common_denominator}
                  </div>
                </section>
              )}

              {(summary.tilt_alerts ?? []).length > 0 && (
                <section className="space-y-2">
                  <div className="text-sm font-semibold text-destructive">Tilt alerts</div>
                  <p className="text-xs text-muted-foreground">
                    Possible tilt detected from trade clusters or notes. Interpretation only, not advice.
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {(summary.tilt_alerts ?? []).map((alert, i) => (
                      <li key={i}>
                        {alert.reason}
                        {alert.time_window && (
                          <span className="text-muted-foreground"> — {alert.time_window}</span>
                        )}
                        {alert.severity && (
                          <span className="ml-1 text-xs text-muted-foreground">({alert.severity})</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="space-y-2">
                <div className="text-sm font-semibold">One Focus Next Week</div>
                <div className="rounded-md border p-4 text-sm">
                  {summary.one_focus_next_week}
                </div>
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
