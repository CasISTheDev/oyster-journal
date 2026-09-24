export type TiltAlert = {
  time_window?: string;
  reason: string;
  severity?: "low" | "medium" | "high";
};

export type WeeklySummary = {
  week_range: string;
  patterns: string[];
  strengths: string[];
  leaks: string[];
  one_focus_next_week: string;
  confidence: number; // 0..1
  common_denominator?: string;
  tilt_alerts?: TiltAlert[];
};
