"use client";

import { AppSidebar } from "@/components/AppSidebar";
import { useBlindReview } from "@/contexts/BlindReviewContext";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { blindReview } = useBlindReview();
  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar />
      <div className="flex flex-1 min-w-0 flex-col">
        {blindReview && (
          <div className="shrink-0 border-b border-border bg-muted/50 px-4 py-1.5 text-center text-xs font-medium text-muted-foreground print:hidden">
            P/L hidden — judge by plan, not result
          </div>
        )}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
