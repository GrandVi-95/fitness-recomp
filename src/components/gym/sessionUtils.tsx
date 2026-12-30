import type { SessionExercise, LoggedSet } from "@/store/gymStore"
import { cn } from "@/lib/utils"

export const WEIGHT_STEP = 2.5

/** ± step for the weight stepper: the exercise's own weight jump when known. */
export function weightStepFor(ex: SessionExercise): number {
  return ex.loadStepKg ?? ex.progression?.stepKg ?? WEIGHT_STEP
}

export function formatElapsed(secs: number): string {
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

/** Top set of the previous session as a REAL performed pair — weight with
 *  its own reps (older persisted sessions lack topSetReps → first set). */
export function prevTopSetLabel(prev: NonNullable<SessionExercise["previousPerformance"]>): string {
  const reps = prev.topSetReps ?? prev.sets[0]?.reps
  const load = prev.topSetWeightKg > 0 ? `${prev.topSetWeightKg} ק"ג` : "BW"
  return reps != null ? `${load} × ${reps}` : load
}

/** Hebrew one-liner for the double-progression suggestion. */
export function ProgressionHint({ ex, compact }: { ex: SessionExercise; compact?: boolean }) {
  const p = ex.progression
  if (!p) return null
  const target =
    p.suggestedDurationSecs != null
      ? `${p.suggestedDurationSecs} שנ'`
      : `${p.suggestedWeightKg > 0 ? `${p.suggestedWeightKg} ק"ג × ` : ""}${p.suggestedReps}`
  return (
    <p
      className={cn(
        "font-semibold",
        compact ? "text-[10px] mt-1 leading-snug" : "text-[11px]",
        p.ready ? "text-[#34C759]" : "text-amber-600"
      )}
    >
      {p.ready ? "⬆ מוכן להתקדם · " : "🎯 "}
      {compact ? `יעד: ${target}` : p.reason}
    </p>
  )
}

/** Derived per-exercise runtime numbers (logged sets, current input values) —
 *  used for both the single-exercise view and each half of a super-set pair. */
export function exerciseRuntime(
  ex: SessionExercise,
  loggedSets: Record<string, LoggedSet[]>,
  inputWeightKg: Record<string, number>,
  inputReps: Record<string, number>,
  inputRpe: Record<string, number>,
  inputDurationSecs: Record<string, number>,
) {
  const allSets = loggedSets[ex.exerciseId] ?? []
  const workingSets = allSets.filter((s) => !s.isWarmup)
  const warmupSets = allSets.filter((s) => s.isWarmup)
  const setsCompleted = workingSets.length
  return {
    workingSets,
    warmupSets,
    setsCompleted,
    allSetsComplete: setsCompleted >= ex.targetSets,
    weight: inputWeightKg[ex.exerciseId] ?? 0,
    reps: inputReps[ex.exerciseId] ?? 8,
    rpe: inputRpe[ex.exerciseId] ?? 7,
    duration: inputDurationSecs[ex.exerciseId] ?? 30,
    isDuration: ex.trackingType === "duration",
  }
}

export type ExerciseRuntime = ReturnType<typeof exerciseRuntime>

// ─────────────────────────────────────────────────────────────
// צבעי קבוצות שרירים
// ─────────────────────────────────────────────────────────────

export const MG_COLORS: Record<string, string> = {
  chest:      "bg-red-50 text-red-600",
  back:       "bg-blue-50 text-blue-600",
  shoulders:  "bg-purple-50 text-purple-600",
  biceps:     "bg-green-50 text-green-600",
  triceps:    "bg-yellow-50 text-yellow-700",
  legs:       "bg-orange-50 text-orange-600",
  quads:      "bg-orange-50 text-orange-600",
  hamstrings: "bg-amber-50 text-amber-700",
  glutes:     "bg-pink-50 text-pink-600",
  calves:     "bg-teal-50 text-teal-600",
  core:       "bg-indigo-50 text-indigo-600",
}

export const MG_HE: Record<string, string> = {
  chest:      "חזה",
  back:       "גב",
  shoulders:  "כתפיים",
  biceps:     "בייספס",
  triceps:    "טרייספס",
  legs:       "רגליים",
  quads:      "קוואדס",
  hamstrings: "ירכיים",
  glutes:     "ישבן",
  calves:     "שוקיים",
  core:       "בטן",
}

export const EQUIPMENT_HE: Record<string, string> = {
  barbell:    "מוט",
  dumbbell:   "משקוליות",
  cable:      "כבל",
  machine:    "מכונה",
  bodyweight: "משקל גוף",
  kettlebell: "קטלבל",
  household:  "אביזר ביתי",
}
