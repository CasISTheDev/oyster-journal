"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type RangePreset = "all" | "week" | "month" | "quarter" | "custom";

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfMonth(d: Date): Date {
  const date = new Date(d);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfQuarter(d: Date): Date {
  const date = new Date(d);
  const month = date.getMonth();
  date.setMonth(Math.floor(month / 3) * 3, 1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getRangeForPreset(
  preset: RangePreset,
  customStart?: string | null,
  customEnd?: string | null
): { startDate: string | null; endDate: string | null } {
  if (preset === "custom" && customStart && customEnd) {
    return { startDate: customStart, endDate: customEnd };
  }
  if (preset === "all") {
    return { startDate: null, endDate: null };
  }
  const now = new Date();
  const today = toISODate(now);
  if (preset === "week") {
    const start = startOfWeek(now);
    return { startDate: toISODate(start), endDate: today };
  }
  if (preset === "month") {
    const start = startOfMonth(now);
    return { startDate: toISODate(start), endDate: today };
  }
  if (preset === "quarter") {
    const start = startOfQuarter(now);
    return { startDate: toISODate(start), endDate: today };
  }
  return { startDate: null, endDate: null };
}

type DateRangeState = {
  rangePreset: RangePreset;
  startDate: string | null;
  endDate: string | null;
  customStart: string | null;
  customEnd: string | null;
};

type DateRangeContextValue = {
  rangePreset: RangePreset;
  startDate: string | null;
  endDate: string | null;
  setRange: (preset: RangePreset, customStart?: string, customEnd?: string) => void;
  /** For API: omit when "all", otherwise pass start_date and end_date */
  queryParams: () => { start_date?: string; end_date?: string };
};

const DateRangeContext = createContext<DateRangeContextValue | null>(null);

const STORAGE_KEY = "oyster_date_range";

const DEFAULT_STATE: DateRangeState = {
  rangePreset: "all",
  startDate: null,
  endDate: null,
  customStart: null,
  customEnd: null,
};

function loadFromStorage(): DateRangeState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<DateRangeState>;
    const preset = (parsed.rangePreset as RangePreset) || "all";
    const customStart = parsed.customStart ?? null;
    const customEnd = parsed.customEnd ?? null;
    const { startDate, endDate } = getRangeForPreset(preset, customStart, customEnd);
    return {
      rangePreset: preset,
      startDate,
      endDate,
      customStart,
      customEnd,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function DateRangeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DateRangeState>(DEFAULT_STATE);

  useEffect(() => {
    setState(loadFromStorage());
  }, []);

  const setRange = useCallback(
    (preset: RangePreset, customStart?: string, customEnd?: string) => {
      const cStart = customStart ?? state.customStart;
      const cEnd = customEnd ?? state.customEnd;
      const { startDate, endDate } = getRangeForPreset(
        preset,
        preset === "custom" ? cStart ?? undefined : undefined,
        preset === "custom" ? cEnd ?? undefined : undefined
      );
      const next: DateRangeState = {
        rangePreset: preset,
        startDate,
        endDate,
        customStart: preset === "custom" ? cStart : state.customStart,
        customEnd: preset === "custom" ? cEnd : state.customEnd,
      };
      setState(next);
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            rangePreset: next.rangePreset,
            customStart: next.customStart,
            customEnd: next.customEnd,
          })
        );
      } catch {}
    },
    [state.customStart, state.customEnd]
  );

  const queryParams = useCallback(() => {
    if (state.startDate == null && state.endDate == null) return {};
    return {
      ...(state.startDate ? { start_date: state.startDate } : {}),
      ...(state.endDate ? { end_date: state.endDate } : {}),
    };
  }, [state.startDate, state.endDate]);

  const value: DateRangeContextValue = useMemo(
    () => ({
      rangePreset: state.rangePreset,
      startDate: state.startDate,
      endDate: state.endDate,
      setRange,
      queryParams,
    }),
    [state.rangePreset, state.startDate, state.endDate, setRange, queryParams]
  );

  return (
    <DateRangeContext.Provider value={value}>
      {children}
    </DateRangeContext.Provider>
  );
}

export function useDateRange(): DateRangeContextValue {
  const ctx = useContext(DateRangeContext);
  if (!ctx) throw new Error("useDateRange must be used within DateRangeProvider");
  return ctx;
}

export function formatRangeShort(startDate: string | null, endDate: string | null): string {
  if (!startDate && !endDate) return "All time";
  if (!startDate) return `through ${endDate}`;
  if (!endDate) return `from ${startDate}`;
  if (startDate === endDate) {
    const d = new Date(startDate);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  const s = new Date(startDate);
  const e = new Date(endDate);
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return `${fmt(s)} – ${fmt(e)}`;
}
