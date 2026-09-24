"use client";

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
      {message}
    </div>
  );
}
