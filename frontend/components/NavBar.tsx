"use client";
//This is the navigation bar for the app

import Link from "next/link"; //Link to the pages
import{ usePathname } from "next/navigation"; //Use the pathname to get the current path

import { Button } from "@/components/ui/button"; //Button component

const nav = [
    { href: "/", label: "Dashboard" },
    { href: "/trades", label: "Trades" },
    { href: "/analytics", label: "Analytics" },

];

export function NavBar() {
    const pathname = usePathname(); //Get the current path
    return (
        <div className = 'w-full border-b'>
            <div className = "mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
                <Link href = "/" className = 'font-semibold tracking-tight'>
                    Oyster
                </Link>
            
            <div className = 'flex items-center gap-2'>
                {nav.map((item) => (
                    <Button key={item.label} asChild variant={pathname === item.href ? "default" : "ghost"} size="sm">
                        <Link href={item.href}>{item.label}</Link>
                    </Button>
                ))}
            </div>
            </div>
        </div>
    );
}