"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { apiFetch } from "@/lib/apiFetch"
import type { TodayData } from "@/components/nutrition/types"

/**
 * Today's nutrition (GET /api/nutrition/today) with:
 *  - refetch whenever the app comes back to the foreground (visibilitychange /
 *    focus / bfcache pageshow), so a phone left open overnight shows the new day;
 *  - out-of-order protection: only the newest request may write state, and a
 *    superseded request is aborted;
 *  - `updateTodayData` for optimistic edits, which also cancels any in-flight
 *    fetch so a stale response can't overwrite the optimistic state.
 *
 * `onData` runs after every successful fetch (latest callback is used).
 */
export function useTodayNutrition(onData?: (data: TodayData) => void) {
  const [todayData, setTodayData] = useState<TodayData | null>(null)
  const [loading, setLoading] = useState(true)

  const requestIdRef = useRef(0)
  const abortRef     = useRef<AbortController | null>(null)
  const hasDataRef   = useRef(false)
  const onDataRef    = useRef(onData)
  useEffect(() => { onDataRef.current = onData })

  const fetchToday = useCallback(async () => {
    const id = ++requestIdRef.current
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const data = await apiFetch<TodayData>("/api/nutrition/today", {
        signal: controller.signal,
        cache:  "no-store",
      })
      if (id !== requestIdRef.current || !data) return
      hasDataRef.current = true
      setTodayData(data)
      onDataRef.current?.(data)
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      console.error("Failed to fetch today's nutrition:", e)
    } finally {
      if (id === requestIdRef.current) setLoading(false)
    }
  }, [])

  const updateTodayData = useCallback((updater: (prev: TodayData | null) => TodayData | null) => {
    // Invalidate any in-flight fetch — it was issued before this change.
    // (Before the first load there is nothing to update optimistically, so
    // the initial fetch is left alone.)
    if (hasDataRef.current) {
      requestIdRef.current++
      abortRef.current?.abort()
      abortRef.current = null
    }
    setTodayData(updater)
  }, [])

  useEffect(() => {
    void fetchToday()
    const onVisible = () => {
      if (document.visibilityState === "visible") void fetchToday()
    }
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) void fetchToday() }
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onVisible)
    window.addEventListener("pageshow", onPageShow)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onVisible)
      window.removeEventListener("pageshow", onPageShow)
      abortRef.current?.abort()
    }
  }, [fetchToday])

  return { todayData, loading, fetchToday, updateTodayData }
}
