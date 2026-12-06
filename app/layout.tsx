import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Manrope } from "next/font/google";
import "./globals.css";

const body = Manrope({ subsets: ["latin"], variable: "--font-body" });
const head = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-head" });

const base = process.env.PAGES_BASE || "";

export const metadata: Metadata = {
  title: "Reboxed · Returns desk",
  description: "Pack what goes out, check what comes back: a returns and packing desk.",
  appleWebApp: { capable: true, title: "Reboxed", statusBarStyle: "default" },
  icons: { apple: `${base}/icons/apple-touch-icon.png` },
};

export const viewport: Viewport = { themeColor: "#1f1c17", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
