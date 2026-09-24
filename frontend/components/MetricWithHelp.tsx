"use client";

/**
 * A single metric block: label, value, optional plain-language explanation, and optional low-data flag.
 */
export function MetricWithHelp({
  label,
  value,
  help,
  lowData,
  valueClassName = "",
}: {
  label: string;
  value: React.ReactNode;
  help?: string;
  lowData?: boolean;
  valueClassName?: string;
}) {
  return (
    <div className="text-sm">
      <div className="text-muted-foreground">{label}</div>
      <div className={`text-xl font-semibold font-mono tabular-nums ${valueClassName}`}>{value}</div>
      {help && (
        <p className="mt-1 text-xs text-muted-foreground max-w-[280px]">{help}</p>
      )}
      {lowData && (
        <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
          Need more trades.
        </p>
      )}
    </div>
  );
}

/** Minimum trades for risk metrics (RoR, expectancy, std dev) to be meaningful. */
export const MIN_TRADES_RISK = 20;

/** Minimum trades for win rate / percentages to be considered reliable. */
export const MIN_TRADES_RELIABLE = 5;
