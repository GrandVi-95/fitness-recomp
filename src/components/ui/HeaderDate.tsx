"use client"

import { useSyncExternalStore } from "react"

// Today's date for the app header. Rendered on the client only (the server
// runs in UTC while the phone is in Israel, so around midnight a
// server-rendered date would mismatch on hydration), and re-read whenever the
// app returns to the foreground or a minute passes — the dashboard layout
// never remounts, so a date computed once would go stale overnight.

function formatToday(): string {
  return new Date().toLocaleDateString("he-IL", {
    weekday: "short",
    month:   "short",
    day:     "numeric",
  })
}

function subscribe(onChange: () => void) {
  const onVisible = () => { if (document.visibilityState === "visible") onChange() }
  document.addEventListener("visibilitychange", onVisible)
  window.addEventListener("focus", onChange)
  const timer = setInterval(onChange, 60_000)
  return () => {
    document.removeEventListener("visibilitychange", onVisible)
    window.removeEventListener("focus", onChange)
    clearInterval(timer)
  }
}

export function HeaderDate() {
  // Server snapshot is empty → no hydration mismatch; the client fills it in.
  const label = useSyncExternalStore(subscribe, formatToday, () => "")
  return (
    <span className="text-xs text-gray-400 font-medium" suppressHydrationWarning>
      {label}
    </span>
  )
}
