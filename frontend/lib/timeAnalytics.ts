import type { Trade } from "@/types/trade";

export type HourBucket = {
  hour: number;
  trades: number;
  wins: number;
  win_rate: number;
};

export type SessionBucket = {
  session: "Asia" | "London" | "NY";
  trades: number;
  wins: number;
  win_rate: number;
};

/** UTC hour 0-23 -> session */
function getSession(utcHour: number): "Asia" | "London" | "NY" {
  if (utcHour >= 0 && utcHour < 8) return "Asia";
  if (utcHour >= 8 && utcHour < 16) return "London";
  return "NY";
}

export function bucketTradesByHour(trades: Trade[]): HourBucket[] {
  const buckets: Record<number, { trades: number; wins: number }> = {};
  for (let h = 0; h < 24; h++) {
    buckets[h] = { trades: 0, wins: 0 };
  }
  for (const t of trades) {
    const d = new Date(t.timestamp);
    const hour = d.getUTCHours();
    buckets[hour].trades += 1;
    if (t.result === "win") buckets[hour].wins += 1;
  }
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    trades: buckets[hour].trades,
    wins: buckets[hour].wins,
    win_rate: buckets[hour].trades > 0 ? buckets[hour].wins / buckets[hour].trades : 0,
  }));
}

export function bucketTradesBySession(trades: Trade[]): SessionBucket[] {
  const buckets: Record<string, { trades: number; wins: number }> = {
    Asia: { trades: 0, wins: 0 },
    London: { trades: 0, wins: 0 },
    NY: { trades: 0, wins: 0 },
  };
  for (const t of trades) {
    const d = new Date(t.timestamp);
    const session = getSession(d.getUTCHours());
    buckets[session].trades += 1;
    if (t.result === "win") buckets[session].wins += 1;
  }
  return (["Asia", "London", "NY"] as const).map((session) => ({
    session,
    trades: buckets[session].trades,
    wins: buckets[session].wins,
    win_rate: buckets[session].trades > 0 ? buckets[session].wins / buckets[session].trades : 0,
  }));
}

/** Market period in EST (Eastern): Premarket, Normal Premarket, Market hours, After hours. */
export type ESTPeriod =
  | "Premarket"
  | "Normal Premarket"
  | "Market hours"
  | "After hours"
  | "Other";

export type ESTPeriodBucket = {
  period: ESTPeriod;
  trades: number;
  wins: number;
  win_rate: number;
  /** Short label for display, e.g. "4:00–8:00" */
  timeRange: string;
};

const EST_PERIOD_ORDER: ESTPeriod[] = [
  "Premarket",
  "Normal Premarket",
  "Market hours",
  "After hours",
  "Other",
];

const EST_PERIOD_RANGES: Record<ESTPeriod, string> = {
  Premarket: "4:00–8:00 AM",
  "Normal Premarket": "8:00–9:30 AM",
  "Market hours": "9:30 AM–4:00 PM",
  "After hours": "4:00–8:00 PM",
  Other: "Other",
};

/** Get hour and minute in America/New_York (EST/EDT) for a timestamp. */
function getESTHourMinute(date: Date): { hour: number; minute: number } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
  const minute = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
  return { hour, minute };
}

/** Bucket a trade into an EST market period (Premarket, Normal Premarket, Market hours, After hours). */
function getESTPeriod(date: Date): ESTPeriod {
  const { hour, minute } = getESTHourMinute(date);
  if (hour >= 4 && hour < 8) return "Premarket";
  if (hour === 8 || (hour === 9 && minute < 30)) return "Normal Premarket";
  if ((hour === 9 && minute >= 30) || (hour >= 10 && hour < 16)) return "Market hours";
  if (hour >= 16 && hour < 20) return "After hours";
  return "Other";
}

/** Bucket trades by EST (Eastern) market period. All times are Eastern (EST/EDT). */
export function bucketTradesByESTPeriod(trades: Trade[]): ESTPeriodBucket[] {
  const buckets: Record<ESTPeriod, { trades: number; wins: number }> = {
    Premarket: { trades: 0, wins: 0 },
    "Normal Premarket": { trades: 0, wins: 0 },
    "Market hours": { trades: 0, wins: 0 },
    "After hours": { trades: 0, wins: 0 },
    Other: { trades: 0, wins: 0 },
  };
  for (const t of trades) {
    const d = new Date(t.timestamp);
    const period = getESTPeriod(d);
    buckets[period].trades += 1;
    if (t.result === "win") buckets[period].wins += 1;
  }
  return EST_PERIOD_ORDER.map((period) => ({
    period,
    trades: buckets[period].trades,
    wins: buckets[period].wins,
    win_rate: buckets[period].trades > 0 ? buckets[period].wins / buckets[period].trades : 0,
    timeRange: EST_PERIOD_RANGES[period],
  }));
}
