"use client"

import { useEffect } from "react"

/**
 * Keeps the screen awake while `active` (Screen Wake Lock API — Safari 16.4+).
 * The browser drops the lock whenever the page is hidden, so it is
 * re-requested when the page becomes visible again, and released on
 * deactivate / unmount.
 */
export function useScreenWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const acquire = async () => {
      if (document.visibilityState !== "visible" || sentinel) return
      try {
        const s = await navigator.wakeLock.request("screen")
        if (cancelled) { void s.release(); return }
        sentinel = s
        s.addEventListener("release", () => { if (sentinel === s) sentinel = null })
      } catch {
        /* denied (low battery, not visible…) — ignore */
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire()
      else if (sentinel) { void sentinel.release(); sentinel = null }
    }

    void acquire()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisibility)
      if (sentinel) { void sentinel.release(); sentinel = null }
    }
  }, [active])
}
