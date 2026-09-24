import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { BlindReviewProvider } from "@/contexts/BlindReviewContext";
import { ConfigProvider } from "@/contexts/ConfigContext";
import { DateRangeProvider } from "@/contexts/DateRangeContext";
import { ThemeProvider } from "@/contexts/ThemeContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Oyster – Trade journal that finds your edge",
  description:
    "Log trades, review performance, and improve. No predictions—just your process.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeScript = `
(function(){
  try {
    var s = localStorage.getItem('oyster_theme');
    if (s === 'light' || s === 'dark') {
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(s);
    }
  } catch (e) {}
})();
`;
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-mono antialiased`}
        suppressHydrationWarning
      >
        <ThemeProvider>
          <ConfigProvider>
            <DateRangeProvider>
              <BlindReviewProvider>
                <AppShell>{children}</AppShell>
              </BlindReviewProvider>
            </DateRangeProvider>
          </ConfigProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
