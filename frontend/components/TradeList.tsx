"use client";
import{
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

import { useEffect, useState } from "react";
import type { Trade } from "@/types/trade";
import { Button } from "./ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TypewriterText } from "@/components/TypewriterText";
import { TradeDetailReviewModal } from "@/components/TradeDetailReviewModal";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

type Props = {
    trades: Trade[];
    /** Shown in the table when there are no trades (keeps table header and one row). */
    emptyMessage?: string;
    onDelete?: (tradeId: string) => Promise<void> | void;
    deletingId?: string | null;
    onEdit?: (trade: Trade) => Promise<void> | void;
    editingId?: string | null;
    onViewNotes?: (trade: Trade) => Promise<void> | void;
    onAiReview?: (trade: Trade) => Promise<void> | void;
    onSaveNotes?: (tradeId: string, notes: string) => Promise<void> | void;
    aiReviewDisabled?: boolean;
    /** Shown as tooltip when AI Review button is disabled (e.g. "Pro feature" or "Limit reached"). */
    aiReviewDisabledReason?: string;
};

export function TradeList({
    trades,
    emptyMessage = "No trades yet.",
    onDelete,
    deletingId,
    onEdit,
    editingId,
    onViewNotes,
    onAiReview,
    onSaveNotes,
    aiReviewDisabled,
    aiReviewDisabledReason,
}: Props) {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [noteTrade, setNoteTrade] = useState<Trade | null>(null);
    const [screenshotTrade, setScreenshotTrade] = useState<Trade | null>(null);
    const [detailReviewTrade, setDetailReviewTrade] = useState<Trade | null>(null);
    const [reviewTrade, setReviewTrade] = useState<Trade | null>(null);
    const [reviewData, setReviewData] = useState<{
        went_well: string[];
        needs_work: string[];
        one_action: string;
        review_confidence: number;
    } | null>(null);
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewError, setReviewError] = useState<string | null>(null);
    const noteHasContent = !!noteTrade?.notes?.trim();

    useEffect(() => {
        if (!noteTrade || noteHasContent) return;
        const timer = setTimeout(() => setNoteTrade(null), 1800);
        return () => clearTimeout(timer);
    }, [noteTrade, noteHasContent]);

    async function handleAiReview(trade: Trade) {
        if (onAiReview) {
            await onAiReview(trade);
            return;
        }
        setReviewTrade(trade);
        setReviewData(null);
        setReviewError(null);
        setReviewLoading(true);
        try {
            const res = await fetch(`${API_BASE}/trades/${trade.id}/ai-review`, {
                cache: "no-store",
            });
            if (!res.ok) {
                throw new Error(`Failed to load AI review (${res.status})`);
            }
            const data = await res.json();
            setReviewData(data);
        } catch (e) {
            setReviewError(e instanceof Error ? e.message : "Failed to load AI review");
        } finally {
            setReviewLoading(false);
        }
    }

    return(
        //Want a clean table not JSON formatted
        <div className = "mt-4">
            <Button onClick={() => setIsCollapsed(!isCollapsed)}>
                {isCollapsed ? (
                    <>
                        <span>▼ </span>
                        <span className="text-success">Show Trades</span>
                    </>
                ) : (
                    <>
                        <span>▲ </span>
                        <span className="text-destructive">Hide Trades</span>
                    </>
                )}
                <span className="font-mono tabular-nums"> ({trades.length})</span>
            </Button>
            {!isCollapsed && (
                <div className="mt-6 overflow-hidden rounded-lg border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="bg-muted text-muted-foreground">ID</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Symbol</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Dir</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Entry</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Exit</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Result</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Screenshot</TableHead>
                                <TableHead className="bg-muted text-muted-foreground">Timestamp</TableHead>
                                {(onDelete || onEdit) && (
                                    <TableHead className="bg-muted text-muted-foreground text-right">
                                        Actions
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                    <TableBody>
                        {trades.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={onDelete || onEdit ? 9 : 8} className="h-24 text-center text-muted-foreground">
                                    {emptyMessage}
                                </TableCell>
                            </TableRow>
                        ) : (
                        [...trades]
                         .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()) //Sorts the trades by timestamp in descending order
                         .map((trade) => (
                            <TableRow key = {trade.id}>
                                <TableCell className="text-right font-mono tabular-nums">{trade.id}</TableCell>
                                <TableCell className="font-mono">{trade.symbol}</TableCell>
                                <TableCell className="font-mono">{trade.direction}</TableCell>
                                <TableCell className="text-right font-mono tabular-nums">{trade.entry_price}</TableCell>
                                <TableCell className="text-right font-mono tabular-nums">{trade.exit_price}</TableCell>
                                <TableCell>
                                    <span
                                      className={
                                        "font-mono money-value " +
                                        (trade.result === "win"
                                          ? "text-success"
                                          : trade.result === "loss"
                                            ? "text-destructive"
                                            : "text-muted-foreground")
                                      }
                                    >
                                      {trade.result}
                                    </span>
                                  </TableCell>
                                <TableCell>
                                    {trade.screenshot_url ? (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            className="h-12 w-12 p-0 hover:bg-transparent"
                                            onClick={() => setScreenshotTrade(trade)}
                                        >
                                            <img
                                                src={resolveScreenshotUrl(trade.screenshot_url)}
                                                alt={`Screenshot for trade ${trade.id}`}
                                                className="h-12 w-12 rounded-md object-cover"
                                            />
                                        </Button>
                                    ) : (
                                        <span className="text-xs text-muted-foreground">No image</span>
                                    )}
                                </TableCell>
                                <TableCell className="text-right font-mono tabular-nums">{formatTime(trade.timestamp)}</TableCell>
                                {(onDelete || onEdit) && (
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            {onEdit && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => onEdit(trade)}
                                                    disabled={editingId === trade.id}
                                                >
                                                    {editingId === trade.id ? "Editing..." : "Edit"}
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="ai"
                                                onClick={() => handleAiReview(trade)}
                                                disabled={aiReviewDisabled}
                                                title={aiReviewDisabled ? (aiReviewDisabledReason ?? "AI Review unavailable") : undefined}
                                            >
                                                AI Review
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setDetailReviewTrade(trade)}
                                            >
                                                Review
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => (onViewNotes ? onViewNotes(trade) : setNoteTrade(trade))}
                                            >
                                                View note
                                            </Button>
                                            {onDelete && (
                                                <Button
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() => onDelete(trade.id)}
                                                    disabled={deletingId === trade.id}
                                                >
                                                    {deletingId === trade.id ? "Deleting..." : "Delete"}
                                                </Button>
                                            )}
                                        </div>
                                    </TableCell>
                                )}
                            </TableRow>
                        ))
                        )}
                    </TableBody>
                </Table>
                </div>
            )}
            <Dialog open={!!noteTrade} onOpenChange={(open) => !open && setNoteTrade(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Trade notes</DialogTitle>
                    </DialogHeader>
                    {noteHasContent ? (
                        <div className="rounded-md border p-4 text-sm text-foreground whitespace-pre-wrap">
                            {noteTrade?.notes}
                        </div>
                    ) : (
                        <Alert variant="destructive">
                            <AlertTitle>No note found</AlertTitle>
                            <AlertDescription>
                                This trade does not have a saved note.
                            </AlertDescription>
                        </Alert>
                    )}
                    {noteHasContent && (
                        <DialogFooter className="mt-4 sm:justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setNoteTrade(null)}
                                className="border-border"
                            >
                                Close
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog open={!!screenshotTrade} onOpenChange={(open) => !open && setScreenshotTrade(null)}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold">Trade screenshot</DialogTitle>
                    </DialogHeader>
                    {screenshotTrade && (
                        <div className="grid gap-4">
                            <div className="flex justify-center rounded-md border bg-muted/50 p-4">
                                <img
                                    src={resolveScreenshotUrl(screenshotTrade.screenshot_url)}
                                    alt={`Screenshot for trade ${screenshotTrade.id}`}
                                    className="max-h-[60vh] w-full rounded-md object-contain"
                                />
                            </div>
                            <div className="grid gap-2 text-base font-semibold text-foreground">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Symbol</span>
                                    <span>{screenshotTrade.symbol}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Direction</span>
                                    <span>{screenshotTrade.direction}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Result</span>
                                    <span>{screenshotTrade.result}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Entry</span>
                                    <span>{screenshotTrade.entry_price}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Exit</span>
                                    <span>{screenshotTrade.exit_price}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Setup</span>
                                    <span>{screenshotTrade.setup ?? "—"}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Timestamp</span>
                                    <span>{formatTime(screenshotTrade.timestamp)}</span>
                                </div>
                            </div>
                            {screenshotTrade.notes?.trim() && (
                                <div className="grid gap-2">
                                    <div className="text-sm font-semibold text-muted-foreground">Notes:</div>
                                    <div className="rounded-md border p-4 text-base font-semibold text-foreground whitespace-pre-wrap">
                                        {screenshotTrade.notes}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter className="mt-2 sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setScreenshotTrade(null)}
                            className="border-border"
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={!!reviewTrade} onOpenChange={(open) => !open && setReviewTrade(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>AI Review</DialogTitle>
                    </DialogHeader>
                    {reviewLoading && (
                        <div className="text-sm text-muted-foreground">Generating review...</div>
                    )}
                    {reviewError && (
                        <Alert variant="destructive">
                            <AlertTitle>Review unavailable</AlertTitle>
                            <AlertDescription>{reviewError}</AlertDescription>
                        </Alert>
                    )}
                    {!reviewLoading && !reviewError && reviewData && (
                        <div className="grid gap-4 text-sm">
                            <div className="grid gap-2">
                                <div className="font-semibold">Went well</div>
                                {reviewData.went_well.length === 0 ? (
                                    <div className="text-muted-foreground">No highlights yet.</div>
                                ) : (
                                    reviewData.went_well.map((item, i) => (
                                        <div key={`well-${i}`}>• <TypewriterText text={item} /></div>
                                    ))
                                )}
                            </div>
                            <div className="grid gap-2">
                                <div className="font-semibold">Needs work</div>
                                {reviewData.needs_work.length === 0 ? (
                                    <div className="text-muted-foreground">Nothing flagged.</div>
                                ) : (
                                    reviewData.needs_work.map((item, i) => (
                                        <div key={`work-${i}`}>• <TypewriterText text={item} /></div>
                                    ))
                                )}
                            </div>
                            <div className="grid gap-2">
                                <div className="font-semibold">One action</div>
                                <div><TypewriterText text={reviewData.one_action || "—"} /></div>
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Confidence: {Math.round(reviewData.review_confidence * 100)}%
                            </div>
                        </div>
                    )}
                    <DialogFooter className="mt-4 sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReviewTrade(null)}
                            className="border-border"
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <TradeDetailReviewModal
                trade={detailReviewTrade}
                open={!!detailReviewTrade}
                onOpenChange={(open) => !open && setDetailReviewTrade(null)}
                onSaveNotes={onSaveNotes}
            />
        </div>
    );
}

function formatTime(iso: string) {
    const d = new Date(iso); //Converts the ISO string to a Date object
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(); //Returns the Date object in a readable format
}

function resolveScreenshotUrl(url: string | null) {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) {
        return url;
    }
    if (url.startsWith("/")) {
        return `${API_BASE}${url}`;
    }
    return `${API_BASE}/uploads/${url}`;
}
