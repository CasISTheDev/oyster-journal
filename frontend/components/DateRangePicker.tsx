"use client";

import { useState } from "react";
import { useDateRange, formatRangeShort } from "@/contexts/DateRangeContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { RangePreset } from "@/contexts/DateRangeContext";

const PRESET_LABELS: Record<RangePreset, string> = {
  all: "All time",
  week: "This week",
  month: "This month",
  quarter: "Last 3 months",
  custom: "Custom",
};

export function DateRangePicker() {
  const { rangePreset, startDate, endDate, setRange } = useDateRange();
  const [customStart, setCustomStart] = useState(startDate ?? "");
  const [customEnd, setCustomEnd] = useState(endDate ?? "");
  const [showCustom, setShowCustom] = useState(rangePreset === "custom");

  function handlePresetChange(value: string) {
    const preset = value as RangePreset;
    if (preset === "custom") {
      setShowCustom(true);
      if (customStart && customEnd) {
        setRange("custom", customStart, customEnd);
      } else {
        setRange("custom");
      }
    } else {
      setShowCustom(false);
      setRange(preset);
    }
  }

  function applyCustom() {
    if (customStart && customEnd) {
      setRange("custom", customStart, customEnd);
    }
  }

  const label = formatRangeShort(startDate, endDate);
  const showLabel = label !== PRESET_LABELS[rangePreset];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="date-range-preset" className="text-sm text-muted-foreground whitespace-nowrap">
          Range:
        </Label>
        <Select
          id="date-range-preset"
          value={rangePreset}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="w-[160px]"
          aria-label="Date range for dashboard and trades"
        >
          <option value="all">{PRESET_LABELS.all}</option>
          <option value="week">{PRESET_LABELS.week}</option>
          <option value="month">{PRESET_LABELS.month}</option>
          <option value="quarter">{PRESET_LABELS.quarter}</option>
          <option value="custom">{PRESET_LABELS.custom}</option>
        </Select>
      </div>
      {showLabel && (
        <span className="text-sm text-muted-foreground tabular-nums">{label}</span>
      )}
      {showCustom && (
        <div className="flex flex-wrap items-end gap-2 ml-2">
          <div className="flex flex-col gap-1">
            <Label className="text-xs">From</Label>
            <Input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-36"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">To</Label>
            <Input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-36"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={applyCustom}>
            Apply
          </Button>
        </div>
      )}
    </div>
  );
}
