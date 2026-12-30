import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

// Cupertino-esque redesign (v1.15.0) — a clean, neutral sans-serif stack
// (Inter, falling back to the OS system font) replaces Geist app-wide.
const inter = Inter({ subsets: ["latin"], variable: "--font-geist" })

export const metadata: Metadata = {
  title: "RecompOS",
  description:
    "AI-powered fitness & nutrition tracker for vegetarian body recomposition.",
}

export const viewport: Viewport = {
  themeColor: "#F9FAFB",
  width: "device-width",
  initialScale: 1,
  // No maximumScale: pinch-zoom stays available (accessibility). iOS input
  // focus-zoom is avoided by keeping form controls at >= 16px instead.
  // Required for env(safe-area-inset-*) to resolve to anything but 0 on iOS —
  // without it, the bottom nav has no way to know about the home-indicator
  // gesture band and its outer buttons sit inside that dead zone.
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="he" dir="rtl" className={inter.variable} suppressHydrationWarning>
      <body className="bg-[#F9FAFB] text-gray-900 antialiased tracking-tight min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  )
}
