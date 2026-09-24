"use client";

export function AINotice() {
  return (
    <div className="rounded-md border bg-muted/40 p-4 text-xs text-muted-foreground space-y-2">
      <p>
        <span className="font-medium">AI = interpreter.</span>{" "}
        Oyster only summarizes your journal + outcomes. No signals. No predictions.
      </p>
      <p>
        Better notes = better feedback (e.g. what you saw, why you entered, how you felt).
      </p>
    </div>
  );
}
