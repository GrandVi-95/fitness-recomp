"use client"

import { useEffect, useState } from "react"
import { useGymStore } from "@/store/gymStore"

export interface RestTimerState {
  secondsRemaining: number
  percentRemaining: number   // 1.0 → 0.0 as timer counts down
  isActive: boolean
  isFinished: boolean        // true once timer hits 0 while active
}

/**
 * Derives real-time countdown from the timestamp stored in Zustand.
 * Uses Date.now() arithmetic so tab-switching / refresh is handled correctly:
 * when the user comes back, the remaining time reflects wall-clock time, not
 * an in-memory countdown that was paused.
 *
 * Only a wall-clock `now` lives in state (ticked from an interval callback);
 * the remaining time is derived during render.
 */
export function useRestTimer(): RestTimerState {
  const restActive = useGymStore((s) => s.restActive)
  const restStartedAt = useGymStore((s) => s.restStartedAt)
  const restDurationSecs = useGymStore((s) => s.restDurationSecs)

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!restActive || restStartedAt === null) return
    const endsAt = restStartedAt + restDurationSecs * 1000
    // First tick on the next frame so there's no visible stale value.
    const raf = requestAnimationFrame(() => setNow(Date.now()))
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endsAt) clearInterval(id)
    }, 250)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
    }
  }, [restActive, restStartedAt, restDurationSecs])

  const running = restActive && restStartedAt !== null
  // `now` may briefly predate restStartedAt right after a rest starts → clamp.
  const secondsRemaining = running
    ? Math.min(restDurationSecs, Math.max(0, restDurationSecs - (now - restStartedAt) / 1000))
    : restDurationSecs

  return {
    secondsRemaining: Math.ceil(secondsRemaining),
    percentRemaining:
      restDurationSecs > 0 ? Math.max(0, secondsRemaining / restDurationSecs) : 0,
    isActive: restActive,
    isFinished: restActive && secondsRemaining <= 0,
  }
}
