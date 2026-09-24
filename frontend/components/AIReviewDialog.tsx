"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { AINotice } from "@/components/AINotice";
import { TypewriterText } from "@/components/TypewriterText";

type AIReview = {
  went_well: string[];
  needs_work: string[];
  one_action: string;
  review_confidence: number;
};

export function AIReviewDialog({
  open,
  onOpenChange,
  review,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  review: AIReview | null;
}) {
  if (!review) return null;

  const confidencePct = Math.round(review.review_confidence * 100);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-card text-card-foreground gap-6">
        <DialogHeader className="space-y-1.5">
          <DialogTitle className="text-xl font-semibold tracking-tight">AI Trade Review</DialogTitle>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Interpretation of your journaled trade — no signals, no predictions. Limit: 3 reviews/day.
          </p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Confidence */}
          <section className="space-y-2">
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Confidence
            </div>
            <div className="flex items-center gap-3">
              <Progress
                value={confidencePct}
                className="h-2 flex-1"
              />
              <span className="text-sm font-mono font-medium tabular-nums text-foreground min-w-[2.5rem]">
                {confidencePct}%
              </span>
            </div>
          </section>

          {/* What went well */}
          <section className="rounded-lg border border-success/20 bg-success/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-2 rounded-full bg-success" aria-hidden />
              <h3 className="text-sm font-semibold text-success">
                What went well
              </h3>
            </div>
            <ul className="space-y-2.5 list-none pl-0 text-sm text-foreground/90 leading-relaxed">
              {review.went_well.map((x, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-success/70 mt-0.5 shrink-0">•</span>
                  <span><TypewriterText text={x} /></span>
                </li>
              ))}
            </ul>
          </section>

          {/* Needs work */}
          <section className="rounded-lg border border-amber-500/20 dark:border-amber-400/20 bg-amber-500/5 dark:bg-amber-400/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-2 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden />
              <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                Needs work
              </h3>
            </div>
            <ul className="space-y-2.5 list-none pl-0 text-sm text-foreground/90 leading-relaxed">
              {review.needs_work.map((x, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-amber-600/80 dark:text-amber-400/80 mt-0.5 shrink-0">•</span>
                  <span><TypewriterText text={x} /></span>
                </li>
              ))}
            </ul>
          </section>

          {/* One actionable adjustment */}
          <section className="rounded-lg border border-primary/25 bg-primary/5 dark:bg-primary/10 p-4 space-y-2">
            <h3 className="text-xs font-medium uppercase tracking-wider text-primary">
              One actionable adjustment
            </h3>
            <div className="text-sm text-foreground leading-relaxed">
              <TypewriterText text={review.one_action} />
            </div>
          </section>

          <AINotice />
        </div>
      </DialogContent>
    </Dialog>
  );
}
