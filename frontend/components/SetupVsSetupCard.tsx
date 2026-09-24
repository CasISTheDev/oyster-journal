"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import type { SetupRow } from "@/lib/analytics";

/** Below this many trades, percentages and averages are flagged as unreliable. */
const MIN_TRADES_RELIABLE = 5;

function formatPct(rate: number | null | undefined): string {
  if (rate == null || !Number.isFinite(rate)) return "—";
  return `${Math.round(rate * 100)}%`;
}

function formatWinRateWithContext(row: SetupRow): string {
  const pct = formatPct(row.win_rate);
  if (row.total_trades < MIN_TRADES_RELIABLE) {
    return `${pct} (${row.wins}/${row.total_trades} trades)`;
  }
  return pct;
}

export function SetupVsSetupCard({
  setupRows,
  setupTags,
}: {
  setupRows: SetupRow[];
  setupTags: string[];
}) {
  const options = setupTags.filter((t) => t !== "ALL");
  const [setupA, setSetupA] = useState<string>("");
  const [setupB, setSetupB] = useState<string>("");
  const effectiveA = setupA && options.includes(setupA) ? setupA : options[0] ?? "";
  const effectiveB = setupB && options.includes(setupB) ? setupB : options[1] ?? options[0] ?? "";
  const rowMap = new Map(setupRows.map((r) => [r.setup, r]));
  const rowA = effectiveA ? rowMap.get(effectiveA) : null;
  const rowB = effectiveB ? rowMap.get(effectiveB) : null;
  const hasData = options.length >= 2;
  const lowSampleA = rowA && rowA.total_trades < MIN_TRADES_RELIABLE;
  const lowSampleB = rowB && rowB.total_trades < MIN_TRADES_RELIABLE;
  const showLowSampleDisclaimer = lowSampleA || lowSampleB;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Compare two setups</CardTitle>
        <p className="text-xs text-muted-foreground font-normal">
          Side-by-side stats. Pick two setups to see how they stack up.
        </p>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <p className="text-sm text-muted-foreground">
            Add at least two setups to your trades to compare them.
          </p>
        ) : (
          <>
            {showLowSampleDisclaimer && (
              <div className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
                <strong>Low sample size.</strong> Percentages and averages from few trades may not be reliable. Log more trades for a clearer comparison.
              </div>
            )}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="setup-a" className="text-sm font-medium text-muted-foreground">
                  Setup A
                </label>
                <Select
                  id="setup-a"
                  value={effectiveA}
                  onChange={(e) => setSetupA(e.target.value)}
                  aria-label="First setup to compare"
                  className="w-44"
                >
                  {options.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </Select>
              </div>
              <span className="text-muted-foreground">vs</span>
              <div className="flex items-center gap-2">
                <label htmlFor="setup-b" className="text-sm font-medium text-muted-foreground">
                  Setup B
                </label>
                <Select
                  id="setup-b"
                  value={effectiveB}
                  onChange={(e) => setSetupB(e.target.value)}
                  aria-label="Second setup to compare"
                  className="w-44"
                >
                  {options.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{effectiveA || "—"}</span>
                  {lowSampleA && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Low sample
                    </span>
                  )}
                </div>
                {rowA ? (
                  <dl className="space-y-1 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Win rate</span>
                      <span className="font-mono tabular-nums money-value">{formatWinRateWithContext(rowA)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Total trades</span>
                      <span className="font-mono tabular-nums">{rowA.total_trades}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">W / L / BE</span>
                      <span className="font-mono tabular-nums">
                        {rowA.wins} / {rowA.losses} / {rowA.breakevens}
                      </span>
                    </div>
                    {Number.isFinite(rowA.average_profit) && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Avg P/L</span>
                        <span className="font-mono tabular-nums money-value">
                          {rowA.average_profit >= 0 ? "+" : ""}
                          {rowA.average_profit.toFixed(2)}
                          {lowSampleA && (
                            <span className="ml-1 text-[10px] text-muted-foreground">(from {rowA.total_trades} trades)</span>
                          )}
                        </span>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">No data for this setup.</p>
                )}
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{effectiveB || "—"}</span>
                  {lowSampleB && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Low sample
                    </span>
                  )}
                </div>
                {rowB ? (
                  <dl className="space-y-1 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Win rate</span>
                      <span className="font-mono tabular-nums money-value">{formatWinRateWithContext(rowB)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Total trades</span>
                      <span className="font-mono tabular-nums">{rowB.total_trades}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">W / L / BE</span>
                      <span className="font-mono tabular-nums">
                        {rowB.wins} / {rowB.losses} / {rowB.breakevens}
                      </span>
                    </div>
                    {Number.isFinite(rowB.average_profit) && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Avg P/L</span>
                        <span className="font-mono tabular-nums money-value">
                          {rowB.average_profit >= 0 ? "+" : ""}
                          {rowB.average_profit.toFixed(2)}
                          {lowSampleB && (
                            <span className="ml-1 text-[10px] text-muted-foreground">(from {rowB.total_trades} trades)</span>
                          )}
                        </span>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">No data for this setup.</p>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
