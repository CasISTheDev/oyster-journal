"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, List, BarChart3, PanelLeftClose, PanelLeft, Moon, Sun, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import { useBlindReview } from "@/contexts/BlindReviewContext";

const SIDEBAR_COLLAPSED_KEY = "oyster-sidebar-collapsed";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trades", label: "Trades", icon: List },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { blindReview, toggleBlindReview } = useBlindReview();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (stored !== null) setCollapsed(stored === "true");
    } catch {
      // ignore
    }
  }, [mounted]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <aside
      className={cn(
        "app-sidebar flex flex-col border-r border-sidebar-border bg-sidebar/95 text-sidebar-foreground backdrop-blur-xl transition-[width] duration-200 ease-in-out",
        collapsed ? "w-[56px]" : "w-[240px]"
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3">
        {!collapsed && (
          <Link href="/" className="font-semibold tracking-tight">
            Oyster
          </Link>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeft className="size-5" /> : <PanelLeftClose className="size-5" />}
        </button>
      </div>
      <nav className="flex flex-1 flex-col gap-1 p-2" aria-label="Sidebar">
        {nav.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200",
                collapsed ? "justify-center px-0" : "",
                isActive
                  ? "bg-gradient-to-r from-sidebar-primary/90 to-sidebar-primary/60 text-sidebar-primary-foreground shadow-[0_0_12px_rgba(139,92,246,0.2)]"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? label : undefined}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border space-y-1 p-2">
        <button
          type="button"
          onClick={toggleBlindReview}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed ? "px-0" : "px-3",
            blindReview && "bg-sidebar-accent/80"
          )}
          aria-label={blindReview ? "Turn off Blind Review" : "Turn on Blind Review"}
          title="Hide P/L so you judge trades by your plan, not the result."
        >
          <EyeOff className="size-5 shrink-0" aria-hidden />
          {!collapsed && <span>{blindReview ? "Blind Review on" : "Blind Review"}</span>}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed ? "px-0" : "px-3"
          )}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? <Sun className="size-5 shrink-0" /> : <Moon className="size-5 shrink-0" />}
          {!collapsed && <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>}
        </button>
      </div>
    </aside>
  );
}
