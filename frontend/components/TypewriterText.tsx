"use client";

import { useEffect, useState } from "react";

type Props = {
  text: string;
  /** Milliseconds per character. Default 24. */
  speed?: number;
  /** Optional class for the wrapper span. */
  className?: string;
};

/**
 * Reveals text character-by-character for a typewriter effect.
 * Resets and re-runs when `text` changes.
 */
export function TypewriterText({ text, speed = 24, className }: Props) {
  const [visibleLength, setVisibleLength] = useState(0);

  useEffect(() => {
    setVisibleLength(0);
    const len = text.length;
    if (len === 0) return;

    const interval = setInterval(() => {
      setVisibleLength((prev) => {
        if (prev >= len) {
          clearInterval(interval);
          return len;
        }
        return prev + 1;
      });
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  const visible = text.slice(0, visibleLength);
  const cursor = visibleLength < text.length ? (
    <span className="inline-block w-0.5 h-[1em] bg-foreground/80 align-baseline animate-pulse" aria-hidden />
  ) : null;

  return (
    <span className={className}>
      {visible}
      {cursor}
    </span>
  );
}
