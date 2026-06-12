import type { Metadata } from "next";
import { Anton, Oswald, Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton" });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Golazo — North America '26 Bet Tracker",
  description:
    "Personal bet tracker for the summer 2026 North America football tournament. Unofficial; not affiliated with FIFA.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anton.variable} ${oswald.variable} ${inter.variable}`}>
      <body>
        <div className="min-h-screen bg-pitch-stripes">
          <Nav />
          <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-muted">
            Golazo is an unofficial personal project. Not affiliated with, endorsed by, or
            sponsored by FIFA. National flags are public domain (FlagCDN). Market data, when
            connected, is sourced from BetsAPI. Bet responsibly.
          </footer>
        </div>
      </body>
    </html>
  );
}
