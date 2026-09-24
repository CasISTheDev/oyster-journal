"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useDateRange } from "@/contexts/DateRangeContext";
import type { RangePreset } from "@/contexts/DateRangeContext";

export function useApplyDateRangeFromUrl() {
  const searchParams = useSearchParams();
  const { setRange } = useDateRange();

  useEffect(() => {
    const range = searchParams.get("range") as RangePreset | null;
    const start = searchParams.get("start_date");
    const end = searchParams.get("end_date");
    if (range && ["all", "week", "month", "quarter", "custom"].includes(range)) {
      if (range === "custom" && start && end) {
        setRange("custom", start, end);
      } else if (range !== "custom") {
        setRange(range);
      }
    } else if (start && end) {
      setRange("custom", start, end);
    }
  }, [searchParams, setRange]);
}
