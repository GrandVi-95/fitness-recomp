"use client"

import { Clock, Trophy, Flame, CheckCircle2 } from "lucide-react"
import { useGymStore, type SessionExercise } from "@/store/gymStore"
import { cn } from "@/lib/utils"
import StepperInput from "./StepperInput"
import { ProgressionHint, prevTopSetLabel, weightStepFor, type ExerciseRuntime } from "./sessionUtils"

// Super-set (two exercises performed back-to-back) pieces of the active
// session screen. Each piece mirrors a SingleExerciseView counterpart.

interface PairProps {
  activeExercises: SessionExercise[]
  runtimes: ExerciseRuntime[]
}

export function SuperSetHeader({ activeExercises, sharedRest }: { activeExercises: SessionExercise[]; sharedRest: number }) {
  return (
        <div className="flex-1 min-w-0">
          <h1 className="text-[1.6rem] font-black leading-tight tracking-tight text-gray-900">
            {activeExercises[0].name}
            <span className="text-[#007AFF] mx-1.5">🔗</span>
            {activeExercises[1].name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-sm text-gray-500">
            <span className="inline-flex items-center gap-1.5 bg-blue-50 text-[#007AFF] rounded-full px-2.5 py-0.5 text-xs font-semibold">
              🔗 סופר-סט
            </span>
            <span className="flex items-center gap-1">
              <Clock size={12} className="text-gray-400" />
              {sharedRest} שנ&apos; מנוחה משותפת
            </span>
          </div>
        </div>
  )
}

export function SuperSetPrevCards({ activeExercises, runtimes }: PairProps) {
  return (
      <div className="grid grid-cols-2 gap-2">
        {activeExercises.map((ex, i) => (
          <div
            key={ex.exerciseId}
            className={cn(
              "rounded-xl p-3",
              ex.previousPerformance
                ? "bg-amber-50 border border-amber-200"
                : "bg-white shadow-[0_4px_16px_rgb(0,0,0,0.04)]"
            )}
          >
            <p className="text-[11px] font-bold text-gray-500 truncate mb-1.5">
              {ex.name}
            </p>
            {ex.previousPerformance ? (
              <div className="flex items-center gap-1.5">
                <Trophy size={12} className="text-[#FF9500] shrink-0" strokeWidth={2.5} />
                <span className="text-sm font-black text-amber-900">
                  {(ex.previousPerformance.topDurationSecs ?? 0) > 0
                    ? `${ex.previousPerformance.topDurationSecs} שנ'`
                    : prevTopSetLabel(ex.previousPerformance)}
                </span>
              </div>
            ) : (
              <p className="text-xs text-gray-500 flex items-center gap-1.5">
                <Flame size={12} className="text-[#007AFF] shrink-0" /> שיא ראשון
              </p>
            )}
            <ProgressionHint ex={ex} compact />
            <p className="text-[11px] text-gray-400 mt-1">{runtimes[i].setsCompleted}/{ex.targetSets} סטים</p>
          </div>
        ))}
      </div>
  )
}

export function SuperSetDots({ activeExercises, runtimes }: PairProps) {
  return (
      <div className="space-y-1.5">
        {activeExercises.map((ex, i) => (
          <div key={ex.exerciseId} className="flex items-center gap-2 px-1">
            <span className="text-[11px] text-gray-400 w-24 truncate shrink-0">{ex.name}</span>
            {runtimes[i].warmupSets.map((_, wi) => (
              <div
                key={`w${wi}`}
                className="w-2.5 h-2.5 rounded-full bg-gray-200 border border-gray-300 shrink-0"
                title={`חימום ${wi + 1}`}
              />
            ))}
            {Array.from({ length: ex.targetSets }).map((_, si) => (
              <div
                key={si}
                className={cn(
                  "h-2.5 rounded-full transition-all duration-300 shrink-0",
                  si < runtimes[i].setsCompleted
                    ? "w-4 bg-[#007AFF]"
                    : si === runtimes[i].setsCompleted && !runtimes[i].allSetsComplete
                    ? "w-2.5 bg-gray-200 border-2 border-[#007AFF] animate-pulse"
                    : "w-2.5 bg-gray-200"
                )}
              />
            ))}
            <span className="text-xs text-gray-500 ms-1">
              {runtimes[i].setsCompleted}/{ex.targetSets}
            </span>
          </div>
        ))}
      </div>
  )
}

export function SuperSetInputs({
  activeExercises,
  runtimes,
  isWarmup,
  nextInRound,
  logExercise,
}: PairProps & {
  isWarmup: boolean
  nextInRound: number
  logExercise: (i: number) => void
}) {
  const adjustWeight   = useGymStore((s) => s.adjustWeight)
  const adjustReps     = useGymStore((s) => s.adjustReps)
  const setWeight      = useGymStore((s) => s.setWeight)
  const setReps        = useGymStore((s) => s.setReps)
  const adjustDuration = useGymStore((s) => s.adjustDuration)
  const setDuration    = useGymStore((s) => s.setDuration)
  return (
        <div className="grid grid-cols-2 gap-3">
          {activeExercises.map((ex, i) => {
            const rt = runtimes[i]
            const isNext = !isWarmup && i === nextInRound
            return (
              <div key={ex.exerciseId} className="space-y-2">
                <p className="text-[11px] font-bold text-gray-500 truncate px-1">
                  {ex.name}
                </p>
                {rt.isDuration ? (
                  <StepperInput
                    compact
                    label="שניות"
                    value={rt.duration}
                    onAdjust={(delta) => adjustDuration(ex.exerciseId, delta)}
                    onSet={(v) => setDuration(ex.exerciseId, v)}
                    step={5}
                    min={5}
                  />
                ) : (
                  <div className="space-y-2">
                    <StepperInput
                      compact
                      label={
                        ex.trackingType === "reps_only" || ex.equipment === "bodyweight"
                          ? "משקל נוסף"
                          : "משקל (ק\"ג)"
                      }
                      value={rt.weight}
                      onAdjust={(delta) => adjustWeight(ex.exerciseId, delta)}
                      onSet={(v) => setWeight(ex.exerciseId, v)}
                      step={weightStepFor(ex)}
                      min={0}
                      isDecimal
                    />
                    <StepperInput
                      compact
                      label="חזרות"
                      value={rt.reps}
                      onAdjust={(delta) => adjustReps(ex.exerciseId, delta)}
                      onSet={(v) => setReps(ex.exerciseId, v)}
                      step={1}
                      min={1}
                    />
                  </div>
                )}
                <button
                  onClick={() => logExercise(i)}
                  disabled={!isWarmup && rt.allSetsComplete}
                  className={cn(
                    "w-full h-12 rounded-xl text-sm font-black flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-40",
                    isWarmup
                      ? "bg-gray-100 border border-gray-200 text-gray-600"
                      : rt.allSetsComplete
                      ? "bg-green-50 text-[#34C759]"
                      : isNext
                      ? "bg-[#34C759] text-white shadow-lg shadow-green-500/30"
                      : "bg-white border-2 border-[#34C759] text-[#34C759]"
                  )}
                >
                  <CheckCircle2 size={16} strokeWidth={2.5} />
                  {isWarmup
                    ? `חימום ${rt.warmupSets.length + 1}`
                    : rt.allSetsComplete
                    ? "הושלם"
                    : `סט ${rt.setsCompleted + 1}/${ex.targetSets}`}
                </button>
              </div>
            )
          })}
        </div>
  )
}
