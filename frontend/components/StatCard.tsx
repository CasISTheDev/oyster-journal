interface StatCardProps {
  title: string;
  value: string | number;
  valueClassName?: string;
  /** Short plain-language explanation of what this metric tells you */
  help?: string;
  /** When true, show a small "Based on few trades" flag */
  lowData?: boolean;
}

export function StatCard({ title, value, valueClassName, help, lowData }: StatCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-muted/30">
      <div className="text-sm text-muted-foreground">{title}</div>
      <div className={`text-2xl font-bold font-mono tabular-nums ${valueClassName ?? ""}`}>{value}</div>
      {help && <p className="text-xs text-muted-foreground max-w-[200px]">{help}</p>}
      {lowData && (
        <p className="text-xs text-amber-600 dark:text-amber-400">Need more trades.</p>
      )}
    </div>
  );
}

