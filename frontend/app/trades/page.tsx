"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { Trade } from "@/types/trade";

import { PageContainer } from "@/components/PageContainer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import { TradeList } from "@/components/TradeList";
import { ImportTradesModal } from "@/components/ImportTradesModal";
import { VaultModal } from "@/components/VaultModal";
import { AIReviewDialog } from "@/components/AIReviewDialog";
import { AINotice } from "@/components/AINotice";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useConfig } from "@/contexts/ConfigContext";
import { useDateRange } from "@/contexts/DateRangeContext";
import { LoadingPlaceholder } from "@/components/LoadingPlaceholder";
import Link from "next/link";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
const ALL_SETUP = "ALL";

async function getErrorMessage(res: Response) {
  try {
    const data = await res.json();
    if (data?.detail) {
      if (Array.isArray(data.detail))
        return data.detail.map((d: any) => d.msg).join(", ");
      return String(data.detail);
    }
    return JSON.stringify(data);
  } catch {
    return await res.text();
  }
}

async function patchTrade(tradeId: string, patch: Record<string, any>) {
  const res = await fetch(`${API_BASE}/trades/${tradeId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await getErrorMessage(res));
  return (await res.json()) as Trade;
}

async function loadTrades(params: Record<string, string> = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = `${API_BASE}/trades${qs ? `?${qs}` : ""}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(await getErrorMessage(res));
  return (await res.json()) as Trade[];
}

async function deleteTrade(tradeId: string) {
  const res = await fetch(`${API_BASE}/trades/${tradeId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await getErrorMessage(res));
}

function formatRetryAfter(value: unknown) {
  if (!value) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    const hours = Math.ceil(value / 3600);
    return `Try again in ~${hours} hour(s).`;
  }
  const parsed = new Date(String(value)).getTime();
  if (Number.isFinite(parsed)) {
    const diffMs = Math.max(0, parsed - Date.now());
    const hours = Math.ceil(diffMs / (1000 * 60 * 60));
    return `Try again in ~${hours} hour(s).`;
  }
  return "";
}

type AiReview = {
  went_well: string[];
  needs_work: string[];
  one_action: string;
  review_confidence: number;
};

async function fetchAiReview(id: string) {
  const res = await fetch(`${API_BASE}/trades/${id}/ai-review`);
  if (!res.ok) {
    let detail: any = null;
    try {
      detail = await res.json();
    } catch {}
    const err: any = new Error(detail?.detail?.message ?? (await getErrorMessage(res)));
    err.status = res.status;
    err.detail = detail;
    throw err;
  }
  return (await res.json()) as AiReview;
}

type AiReviewUsage = {
  limit: number;
  remaining: number;
  reset_at: string | null;
};

async function fetchAiReviewUsage() {
  const res = await fetch(`${API_BASE}/ai-review/usage`);
  if (!res.ok) throw new Error(await getErrorMessage(res));
  return (await res.json()) as AiReviewUsage;
}


export default function TradesPage() {
  const { queryParams, startDate, endDate } = useDateRange();
  const params = queryParams();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [setupFilter, setSetupFilter] = useState<string>(ALL_SETUP);
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const { pro } = useConfig();
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  //Editing state
  const [editingId, setEditingId] = useState<Trade | null>(null);
  const [editSymbol, setEditSymbol] = useState("");
  const [editDirection, setEditDirection] = useState<Trade["direction"]>("long");
  const [editEntryPrice, setEditEntryPrice] = useState("");
  const [editExitPrice, setEditExitPrice] = useState("");
  const [editQuantity, setEditQuantity] = useState("1");
  const [editNotes, setEditNotes] = useState("");
  const [editSetup, setEditSetup] = useState("");
  const [noteTrade, setNoteTrade] = useState<Trade | null>(null);
  const [reviewing, setReviewing] = useState<Trade | null>(null);
  const [review, setReview] = useState<AiReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewUsage, setReviewUsage] = useState<AiReviewUsage | null>(null);
  const [reviewUsageError, setReviewUsageError] = useState<string | null>(null);
  const noteHasContent = !!noteTrade?.notes?.trim();

  const computedEditResult = useMemo(() => {
    if (!editingId) return "—";
    const entryPrice = Number(editEntryPrice);
    const exitPrice = Number(editExitPrice);
    if (!Number.isFinite(entryPrice) || !Number.isFinite(exitPrice) || entryPrice <= 0 || exitPrice <= 0) {
      return "—";
    }
    if (exitPrice === entryPrice) return "break-even";
    if (editDirection === "long") {
      return exitPrice > entryPrice ? "win" : "loss";
    }
    return exitPrice < entryPrice ? "win" : "loss";
  }, [editingId, editEntryPrice, editExitPrice]);


  function openEditDialog(trade: Trade) {
    setEditingId(trade);
    setEditSymbol(trade.symbol ?? "");
    setEditDirection(trade.direction ?? "long");
    setEditEntryPrice(trade.entry_price.toString());
    setEditExitPrice(trade.exit_price.toString());
    setEditQuantity((trade.quantity != null && trade.quantity > 0) ? String(trade.quantity) : "1");
    setEditNotes(trade.notes ?? "");
    setEditSetup(trade.setup ?? "");
    setEditError(null);
  }

  function openNotes(trade: Trade) {
    setNoteTrade(trade);
  }

  async function loadReviewUsage() {
    try {
      const data = await fetchAiReviewUsage();
      setReviewUsage(data);
      setReviewUsageError(null);
    } catch (e) {
      setReviewUsageError(e instanceof Error ? e.message : "Unable to load AI review usage");
    }
  }

  async function openAiReview(trade: Trade) {
    setReviewing(trade);
    setReview(null);
    setReviewLoading(true);
    setReviewError(null);

    try {
      const data = await fetchAiReview(String(trade.id));
      setReview(data);
    } catch (e: any) {
      if (e?.status === 429) {
        const retryAfter = e?.detail?.detail?.retry_after ?? e?.detail?.retry_after;
        const retryText = formatRetryAfter(retryAfter);
        setReviewError(
          `AI review limit reached (3/day).${retryText ? ` ${retryText}` : ""}`
        );
      } else {
        setReviewError(e instanceof Error ? e.message : "AI review failed");
      }
    } finally {
      setReviewLoading(false);
      loadReviewUsage();
    }
  }
  async function saveEdit() {
    if (!editingId) return;


  const symbol = editSymbol.trim();
  if (!symbol) return setEditError("Symbol cannot be empty");

  const entryPrice = Number(editEntryPrice);
  const exitPrice = Number(editExitPrice);
  const qty = Number(editQuantity);

  if (isNaN(entryPrice) || isNaN(exitPrice) || entryPrice <= 0 || exitPrice <= 0)
    return setEditError("Prices must be positive numbers");
  if (isNaN(qty) || qty <= 0)
    return setEditError("Quantity must be a positive number");
  const patch = {
    symbol,
    direction: editDirection,
    entry_price: entryPrice,
    exit_price: exitPrice,
    quantity: qty,
    notes: editNotes.trim() || null,
    setup: editSetup.trim() || null,
  };

  setLoading(true);
  setEditError(null);
  try {
    await patchTrade(editingId.id, patch);
    setEditingId(null);
    await refresh();
  } catch (e) {
    setEditError(e instanceof Error ? e.message : "Unknown error");
  } finally {
    setLoading(false);
  }

  }







  const setupTags = useMemo(() => {
    const set = new Set<string>();
    for (const t of trades) {
      const s = (t.setup ?? "").trim();
      if (s) set.add(s);
    }
    return [ALL_SETUP, ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [trades]);

  const filteredTrades = useMemo(() => {
    const setupFiltered =
      setupFilter === ALL_SETUP
        ? trades
        : trades.filter((t) => (t.setup ?? "").trim() === setupFilter);

    const q = query.trim().toLowerCase();
    if (!q) return setupFiltered;

    return setupFiltered.filter((t) => {
      const symbol = (t.symbol ?? "").toLowerCase();
      const setup = (t.setup ?? "").toLowerCase();
      const result = (t.result ?? "").toLowerCase();
      const notes = (t.notes ?? "").toLowerCase();
      return (
        symbol.includes(q) ||
        setup.includes(q) ||
        result.includes(q) ||
        notes.includes(q)
      );
    });
  }, [trades, setupFilter, query]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTrades(await loadTrades(params));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  async function handleSaveNotes(tradeId: string, notes: string) {
    await patchTrade(tradeId, { notes });
    await refresh();
  }

  useEffect(() => {
    refresh();
  }, [refresh]);

  function onSelectSetup(next: string) {
    setSetupFilter(next);
  }


  function onDeleteTrade(tradeId: string) {
    setPendingDeleteId(tradeId);
    setDeleteConfirmText("");
  }

  async function confirmDelete() {
    if (!pendingDeleteId) return;
    if (deleteConfirmText.trim().toUpperCase() !== "CONFIRM") {
      setError('Type "CONFIRM" to delete this trade.');
      return;
    }
    setDeletingId(pendingDeleteId);
    setError(null);
    try {
      await deleteTrade(pendingDeleteId);
      await refresh();
      setPendingDeleteId(null);
      setDeleteConfirmText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setDeletingId(null);
    }
  }

  function cancelDelete() {
    setPendingDeleteId(null);
    setDeleteConfirmText("");
  }


  useEffect(() => {
    loadReviewUsage();
  }, []);

  return (
    <PageContainer>
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Trades</h1>
          <p className="text-sm text-muted-foreground">
            Full ledger view with filtering and authoritative stats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <DateRangePicker />
          <Button
            variant="outline"
            aria-label="Export trades as CSV (uses current date range)"
            onClick={async () => {
              const exportParams = new URLSearchParams({ format: "csv" });
              if (params.start_date) exportParams.set("start_date", params.start_date);
              if (params.end_date) exportParams.set("end_date", params.end_date);
              const url = `${API_BASE}/trades/export?${exportParams.toString()}`;
              try {
                const res = await fetch(url);
                if (!res.ok) throw new Error(await getErrorMessage(res));
                const blob = await res.blob();
                const blobUrl = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = blobUrl;
                a.download = "oyster-trades.csv";
                a.click();
                URL.revokeObjectURL(blobUrl);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Export failed");
              }
            }}
          >
            Export CSV
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)} aria-label="Import trades from CSV">
            Import CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => setVaultOpen(true)}
            disabled={!pro}
            aria-label="Export or import encrypted vault"
            title={!pro ? "Pro feature" : undefined}
          >
            {pro ? "Vault" : "Vault (Pro)"}
          </Button>
          <Button onClick={refresh} disabled={loading} aria-label="Refresh trades list">
            Refresh
          </Button>
        </div>
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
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

      {loading && trades.length === 0 && !error ? (
        <LoadingPlaceholder message="Loading trades…" />
      ) : (
      <>
      <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Filter</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {setupTags.map((tag) => {
            const active = tag === setupFilter;
            return (
              <Button
                key={tag}
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => onSelectSetup(tag)}
                disabled={loading}
              >
                {tag}
              </Button>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/50 p-4">
            <div>
              <div className="text-sm font-semibold">AI Review Usage</div>
              <div className="text-xs text-muted-foreground">
                Limit: 3 reviews per day. Resets daily.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {reviewUsage ? (
                <>
                  <Badge variant="outline">
                    {reviewUsage.limit === -1 ? "Unlimited (Pro)" : `${reviewUsage.remaining} / ${reviewUsage.limit} remaining`}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {reviewUsage.reset_at ? formatRetryAfter(reviewUsage.reset_at) : ""}
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {reviewUsageError ?? "Loading usage..."}
                </span>
              )}
            </div>
          </div>
          <div className="mb-4">
            <Input
              placeholder="Search symbol, setup, or notes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="mb-3 text-sm text-muted-foreground">
            {`Showing ${filteredTrades.length} of ${trades.length} trades`}
            {setupFilter !== ALL_SETUP ? ` for setup "${setupFilter}"` : ""}
            {query.trim() ? ` matching "${query.trim()}"` : ""}
            .
          </div>
          <TradeList
            trades={filteredTrades}
            emptyMessage={trades.length === 0 ? "No trades yet. Log your first trade from the Dashboard." : "No trades in this range."}
            onDelete={onDeleteTrade}
            deletingId={deletingId}
            onEdit={openEditDialog}
            editingId={editingId?.id ?? null}
            onViewNotes={openNotes}
            onAiReview={openAiReview}
            onSaveNotes={handleSaveNotes}
            aiReviewDisabled={reviewUsage != null && reviewUsage.remaining === 0}
            aiReviewDisabledReason={
              reviewUsage != null && reviewUsage.remaining === 0
                ? "AI review limit reached (3/day). Resets at shown time."
                : undefined
            }
          />
        </CardContent>
      </Card>
      </div>

      <Dialog
        open={!!editingId}
        onOpenChange={(open) => {
          if (!open) {
            setEditingId(null);
            setEditError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pb-2">
            <DialogTitle>Edit trade</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4">
            {editError && (
              <Alert variant="destructive">
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            )}
            <div className="grid gap-2">
              <Label>Symbol</Label>
              <Input
                value={editSymbol}
                onChange={(event) => setEditSymbol(event.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label>Setup (optional)</Label>
              <Input
                value={editSetup}
                onChange={(event) => setEditSetup(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Direction</Label>
              <div className="flex gap-2">
                {(["long", "short"] as const).map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    type="button"
                    variant={editDirection === value ? "default" : "outline"}
                    onClick={() => setEditDirection(value)}
                    disabled={loading}
                  >
                    {value}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Entry</Label>
                <Input
                  value={editEntryPrice}
                  onChange={(event) => setEditEntryPrice(event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label>Exit</Label>
                <Input
                  value={editExitPrice}
                  onChange={(event) => setEditExitPrice(event.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Quantity (position size)</Label>
              <Input
                type="number"
                min={0.0001}
                step="any"
                value={editQuantity}
                onChange={(event) => setEditQuantity(event.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label>Result (calculated)</Label>
              <div className="rounded-md border px-4 py-2 text-sm font-semibold">
                {computedEditResult}
              </div>
            </div>

            <div className="grid gap-2 pt-1">
              <Label>Notes (optional)</Label>
              <Textarea
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
                placeholder="Add context for this trade..."
                className="min-h-28 resize-y"
              />
            </div>
            <div className="grid gap-2">
              <Label>Screenshot (optional)</Label>
              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file || !editingId) return;
                  const isValidType = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
                  if (!isValidType) {
                    setEditError("Only PNG, JPEG, or WebP images are allowed.");
                    event.target.value = "";
                    return;
                  }

                  const form = new FormData();
                  form.append("file", file);

                  setLoading(true);
                  setEditError(null);
                  try {
                    const res = await fetch(
                      `${API_BASE}/trades/${editingId.id}/attachment`,
                      { method: "POST", body: form }
                    );
                    if (!res.ok) throw new Error(await getErrorMessage(res));
                    setEditingId(null);
                    await refresh();
                  } catch (e) {
                    setEditError(e instanceof Error ? e.message : "Upload failed");
                  } finally {
                    setLoading(false);
                  }
                }}
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditingId(null)} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={loading}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!noteTrade} onOpenChange={(open) => !open && setNoteTrade(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Trade notes</DialogTitle>
          </DialogHeader>
          {noteHasContent ? (
            <div className="rounded-md border p-4 text-sm whitespace-pre-wrap">
              {noteTrade?.notes}
            </div>
          ) : (
            <Alert variant="destructive">
              <AlertTitle>No note found</AlertTitle>
              <AlertDescription>This trade does not have a saved note.</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="mt-4 sm:justify-end">
            <Button variant="outline" onClick={() => setNoteTrade(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {reviewLoading || reviewError ? (
        <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewing(null)}>
          <DialogContent className="max-w-xl">
            {reviewLoading ? (
              <div className="text-sm text-muted-foreground">Generating review…</div>
            ) : (
              <ErrorBanner message={reviewError ?? "AI review failed."} />
            )}
          </DialogContent>
        </Dialog>
      ) : (
        <AIReviewDialog
          open={!!reviewing}
          onOpenChange={(v) => !v && setReviewing(null)}
          review={review}
        />
      )}

      </>
      )}

      {pendingDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md overflow-hidden border border-border bg-card shadow-lg">
            <div className="border-b border-border bg-destructive px-6 py-4">
              <div className="text-sm uppercase tracking-wide text-destructive-foreground">
                Action required
              </div>
              <div className="text-lg font-semibold text-destructive-foreground">Confirm delete</div>
            </div>
            <CardContent className="space-y-4 pt-4">
              <div className="text-sm text-muted-foreground">
                This will permanently delete trade <span className="font-mono tabular-nums">#{pendingDeleteId}</span>. To confirm,
                type <span className="font-semibold font-mono">CONFIRM</span>{" "}
                below.
              </div>
              <Input
                placeholder='Type "CONFIRM" to delete'
                value={deleteConfirmText}
                onChange={(event) => setDeleteConfirmText(event.target.value)}
              />
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  onClick={cancelDelete}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDelete}
                  disabled={deletingId === pendingDeleteId}
                >
                  {deletingId === pendingDeleteId ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ImportTradesModal
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={refresh}
      />
      <VaultModal
        open={vaultOpen}
        onOpenChange={setVaultOpen}
        onImportSuccess={refresh}
      />
    </PageContainer>
  );
}
