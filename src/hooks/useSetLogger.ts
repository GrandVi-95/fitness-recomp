"use client"

import { useCallback } from "react"
import {
  useGymStore,
  type SessionExercise,
  type LoggedSet,
  type SetPayload,
  type LastLoggedSetInfo,
} from "@/store/gymStore"
import type { ExerciseRuntime } from "@/components/gym/sessionUtils"
import { unlockRestBeep } from "@/hooks/useRestBeep"

interface SetLoggerParams {
  sessionId: string | null
  activeExercises: SessionExercise[]
  runtimes: ExerciseRuntime[]
  isWarmup: boolean
  sharedRest: number
  currentEx: SessionExercise | undefined
  rpe: number
  loggedSets: Record<string, LoggedSet[]>
}

/** Set-logging actions for the active session screen (single exercise or
 *  super-set pair): log a set, log a timed hold, end a partial round. */
export function useSetLogger({
  sessionId,
  activeExercises,
  runtimes,
  isWarmup,
  sharedRest,
  currentEx,
  rpe,
  loggedSets,
}: SetLoggerParams) {
  const recordSet = useGymStore((s) => s.recordSet)
  const startRest = useGymStore((s) => s.startRest)

  // ── תיעוד סט לתרגיל אחד (בודד, או חצי אחד של סופר-סט) ─────────────────────
  // Each super-set half is logged independently, so partial rounds are real
  // data. The shared rest starts only once both halves are done for the
  // round (or the user explicitly ends the round).
  const logExercise = useCallback((i: number) => {
    const ex = activeExercises[i]
    const rt = runtimes[i]
    if (!sessionId || !ex || !rt) return
    if (!isWarmup && rt.allSetsComplete) return // never write past target

    const setNumber = isWarmup ? rt.warmupSets.length + 1 : rt.workingSets.length + 1
    const setData: Omit<SetPayload, "clientId"> = rt.isDuration
      ? { exerciseId: ex.exerciseId, setNumber, reps: 0, weightKg: 0, rpe: rt.rpe, isWarmup, durationSecs: rt.duration }
      : { exerciseId: ex.exerciseId, setNumber, reps: rt.reps, weightKg: rt.weight, rpe: rt.rpe, isWarmup }
    unlockRestBeep() // tap = user gesture → lets the rest-end beep play on iOS
    recordSet(setData)

    if (isWarmup) return // warm-ups never start the rest timer

    const info: LastLoggedSetInfo = {
      exerciseName: ex.name,
      weightKg: rt.isDuration ? 0 : rt.weight,
      reps: rt.isDuration ? 0 : rt.reps,
      setNumber,
      isWarmup: false,
      ...(rt.isDuration && { durationSecs: rt.duration }),
    }

    if (activeExercises.length < 2) {
      startRest(ex.restSeconds, info)
      return
    }
    // Super-set: rest once the partner already did this round (or is done).
    const partner = runtimes[1 - i]
    if (partner.allSetsComplete || partner.setsCompleted >= setNumber) {
      startRest(sharedRest, {
        ...info,
        exerciseName: activeExercises.map((e) => e.name).join(" 🔗 "),
      })
    }
  }, [sessionId, activeExercises, runtimes, isWarmup, recordSet, startRest, sharedRest])

  // Explicitly close a partial super-set round (e.g. skipped the partner).
  const handleEndRound = useCallback(() => {
    const leadIdx = runtimes[0]?.setsCompleted >= (runtimes[1]?.setsCompleted ?? 0) ? 0 : 1
    const lead = activeExercises[leadIdx]
    const last = runtimes[leadIdx]?.workingSets.at(-1)
    if (!lead || !last) return
    startRest(sharedRest, {
      exerciseName: activeExercises.map((e) => e.name).join(" 🔗 "),
      weightKg: last.weightKg,
      reps: last.reps,
      setNumber: last.setNumber,
      isWarmup: false,
      ...(last.durationSecs != null && { durationSecs: last.durationSecs }),
    })
  }, [activeExercises, runtimes, sharedRest, startRest])

  // ── תיעוד החזקה סטטית (פלאנק וכד') ──────────────────────────────────────────
  const handleLogHold = useCallback((durationSecs: number) => {
    if (!sessionId || !currentEx) return
    unlockRestBeep()
    const allSetsForEx = loggedSets[currentEx.exerciseId] ?? []
    const setNumber    = allSetsForEx.filter((s) => !s.isWarmup).length + 1
    recordSet({
      exerciseId: currentEx.exerciseId,
      setNumber,
      reps: 0,
      weightKg: 0,
      rpe,
      isWarmup: false,
      durationSecs,
    })
    startRest(currentEx.restSeconds, {
      exerciseName: currentEx.name,
      weightKg: 0,
      reps: 0,
      setNumber,
      isWarmup: false,
      durationSecs,
    })
  }, [sessionId, currentEx, rpe, loggedSets, recordSet, startRest])

  return { logExercise, handleEndRound, handleLogHold }
}
