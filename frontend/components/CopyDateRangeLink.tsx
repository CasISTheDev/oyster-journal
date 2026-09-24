"use client";

import { usePathname } from "next/navigation";
import { useDateRange } from "@/contexts/DateRangeContext";
import { Button } from "@/components/ui/button";
import { Link2 } from "lucide-react";
import { useState } from "react";

export function CopyDateRangeLink() {
  const pathname = usePathname();
  const { rangePreset, startDate, endDate } = useDateRange();
  const [copied, setCopied] = useState(false);

  function getShareableUrl(): string {
    const url = new URL(pathname, typeof window !== "undefined" ? window.location.origin : "");
    url.searchParams.set("range", rangePreset);
    if (startDate) url.searchParams.set("start_date", startDate);
    if (endDate) url.searchParams.set("end_date", endDate);
    return url.toString();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(getShareableUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copyLink}
      className="gap-2"
      aria-label="Copy link to this view (includes date range)"
    >
      <Link2 className="size-4" aria-hidden />
      {copied ? "Copied!" : "Copy link"}
    </Button>
  );
}
