"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "outline";

export function Badge({
  variant = "default",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  const base =
    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold";
  const variants: Record<BadgeVariant, string> = {
    default: "border-transparent bg-primary text-primary-foreground",
    outline: "border-border text-foreground",
  };

  return <span className={cn(base, variants[variant], className)} {...props} />;
}
