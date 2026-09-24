"use client";

import { useState, useEffect } from "react";
import type { Trade } from "@/types/trade";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MIN_NOTES_TO_REVEAL = 50;

function tradePnl(t: Trade): number {
  if (t.direction === "long") return t.exit_price - t.entry_price;
  return t.entry_price - t.exit_price;
}

type Props = {
  trade: Trade | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveNotes?: (tradeId: string, notes: string) => Promise<void> | void;
};

export function TradeDetailReviewModal({
  trade,
  open,
  onOpenChange,
  onSaveNotes,
}: Props) {
  const [notes, setNotes] = useState(trade?.notes ?? "");
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (trade) {
      setNotes(trade.notes ?? "");
      setRevealed(false);
    }
  }, [trade?.id]);

  const notesLength = (notes ?? "").trim().length;
  const canReveal = notesLength >= MIN_NOTES_TO_REVEAL;
  const pnl = trade ? tradePnl(trade) : 0;
  const pnlFormatted =
    trade && (pnl > 0 ? `+${pnl.toFixed(2)}` : pnl.toFixed(2));

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setRevealed(false);
      setNotes(trade?.notes ?? "");
    }
    onOpenChange(next);
  };

  const handleReveal = async () => {
    if (!trade || !canReveal) return;
    if (onSaveNotes && notes.trim() !== (trade.notes ?? "").trim()) {
      setSaving(true);
      try {
        await onSaveNotes(trade.id, notes.trim());
      } finally {
        setSaving(false);
      }
    }
    setRevealed(true);
  };

  if (!trade) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Review trade</DialogTitle>
          <p className="text-sm text-muted-foreground font-normal">
            Add at least {MIN_NOTES_TO_REVEAL} characters in notes to unlock P/L. Review by execution first.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Symbol</span>
              <div className="font-mono">{trade.symbol}</div>
            </div>
            <div>
              <span className="text-muted-foreground">Direction</span>
              <div className="font-mono">{trade.direction}</div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-notes">Notes</Label>
            <Textarea
              id="review-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What did you see? What was your plan? Add at least 50 characters to unlock P/L."
              className="min-h-[120px] resize-y"
              maxLength={2000}
            />
            <p className="text-xs text-muted-foreground">
              {notesLength} / {MIN_NOTES_TO_REVEAL} characters minimum
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            {!revealed ? (
              <>
                <p className="text-sm text-muted-foreground mb-3">
                  {canReveal
                    ? "Notes are long enough. Click below to reveal P/L."
                    : `Add at least ${MIN_NOTES_TO_REVEAL} characters in notes to unlock P/L.`}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleReveal}
                  disabled={!canReveal || saving}
                >
                  {saving ? "Saving…" : "Reveal P/L"}
                </Button>
              </>
            ) : (
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Result</div>
                <div
                  className={
                    trade.result === "win"
                      ? "text-success font-semibold"
                      : trade.result === "loss"
                        ? "text-destructive font-semibold"
                        : "text-muted-foreground font-semibold"
                  }
                >
                  {trade.result}
                </div>
                <div className="text-sm text-muted-foreground mt-2">P/L</div>
                <div className="font-mono text-lg tabular-nums money-value">
                  {pnlFormatted}
                </div>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
