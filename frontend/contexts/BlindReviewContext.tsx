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

const STORAGE_KEY = "oyster_blind_review";
const BODY_CLASS = "oyster-blind-review";

function getStored(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function applyBlindReview(active: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (active) {
    root.classList.add(BODY_CLASS);
  } else {
    root.classList.remove(BODY_CLASS);
  }
}

type BlindReviewContextValue = {
  blindReview: boolean;
  setBlindReview: (value: boolean) => void;
  toggleBlindReview: () => void;
};

const BlindReviewContext = createContext<BlindReviewContextValue | null>(null);

export function BlindReviewProvider({ children }: { children: ReactNode }) {
  const [blindReview, setBlindReviewState] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = getStored();
    setBlindReviewState(stored);
    applyBlindReview(stored);
    setMounted(true);
  }, []);

  const setBlindReview = useCallback((value: boolean) => {
    setBlindReviewState(value);
    applyBlindReview(value);
    try {
      localStorage.setItem(STORAGE_KEY, value ? "true" : "false");
    } catch {}
  }, []);

  const toggleBlindReview = useCallback(() => {
    setBlindReviewState((prev) => {
      const next = !prev;
      applyBlindReview(next);
      try {
        localStorage.setItem(STORAGE_KEY, next ? "true" : "false");
      } catch {}
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ blindReview, setBlindReview, toggleBlindReview }),
    [blindReview, setBlindReview, toggleBlindReview]
  );

  return (
    <BlindReviewContext.Provider value={value}>
      {children}
    </BlindReviewContext.Provider>
  );
}

export function useBlindReview(): BlindReviewContextValue {
  const ctx = useContext(BlindReviewContext);
  if (!ctx) throw new Error("useBlindReview must be used within BlindReviewProvider");
  return ctx;
}
