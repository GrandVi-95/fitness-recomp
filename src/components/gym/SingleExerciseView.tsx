"use client"

import { Clock, Trophy, Flame } from "lucide-react"
import { useGymStore, type SessionExercise } from "@/store/gymStore"
import { cn } from "@/lib/utils"
import StepperInput from "./StepperInput"
import LoadStepControl from "./LoadStepControl"
import { ProgressionHint, prevTopSetLabel, weightStepFor, EQUIPMENT_HE, type ExerciseRuntime } from "./sessionUtils"

// Single-exercise pieces of the active session screen. Each piece mirrors a
// SuperSetView counterpart.

export function SingleExerciseHeader({ currentEx, isDuration }: { currentEx: SessionExercise; isDuration: boolean }) {
  return (
        <div className="flex-1 min-w-0">
          <h1 className="text-[2rem] font-black leading-none tracking-tight text-gray-900">
            {currentEx.name}
          </h1>
          <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
            <span className="font-medium text-gray-600">
              {currentEx.targetSets} × {currentEx.targetReps}
              {isDuration && " שנ'"}
            </span>
            <span className="text-gray-300">·</span>
            <span className="flex items-center gap-1">
              <Clock size={12} className="text-gray-400" />
              {currentEx.restSeconds} שנ&apos; מנוחה
            </span>
            <span className="text-gray-300">·</span>
            <span className="capitalize text-gray-400">
              {EQUIPMENT_HE[currentEx.equipment] ?? currentEx.equipment}
            </span>
          </div>
        </div>
  )
}

export function SingleExercisePrevCard({ currentEx }: { currentEx: SessionExercise }) {
  return currentEx.previousPerformance ? (
      <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy size={17} className="text-[#FF9500]" strokeWidth={2.5} />
            <span className="text-sm font-bold text-amber-700 tracking-wide">
              קודם — {currentEx.previousPerformance.sessionDate}
            </span>
          </div>
          <span className="text-[11px] text-amber-600">
            {(currentEx.previousPerformance.topDurationSecs ?? 0) > 0
              ? `שיא: ${currentEx.previousPerformance.topDurationSecs} שנ'`
              : `${currentEx.previousPerformance.totalVolume.toLocaleString()} ק"ג סה"כ`}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {currentEx.previousPerformance.sets.map((s, i) => (
            <div
              key={i}
              className="flex items-baseline gap-1 bg-amber-100 border border-amber-200 rounded-xl px-3 py-2"
            >
              <span className="text-[10px] text-amber-500 font-semibold me-0.5">
                {i + 1}
              </span>
              {(s.durationSecs ?? 0) > 0 ? (
                <span className="text-sm font-black text-amber-900">
                  {s.durationSecs} שנ&apos;
                </span>
              ) : (
                <>
                  <span className="text-sm font-black text-amber-900">
                    {s.weightKg > 0 ? `${s.weightKg}ק"ג` : "BW"}
                  </span>
                  <span className="text-amber-400 text-xs mx-0.5">×</span>
                  <span className="text-sm font-black text-amber-900">
                    {s.reps}
                  </span>
                </>
              )}
              {s.rpe != null && (
                <span className="text-[10px] text-amber-500 ms-0.5">
                  @{s.rpe}
                </span>
              )}
            </div>
          ))}
        </div>

        {currentEx.progression ? (
          <div className="border-t border-amber-200 pt-2 text-center">
            <ProgressionHint ex={currentEx} />
            <LoadStepControl ex={currentEx} />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-amber-200" />
            <p className="text-[11px] text-amber-600 font-semibold">
              ↑ התאם או שפר מספרים אלה להתקדמות
            </p>
            <div className="h-px flex-1 bg-amber-200" />
          </div>
        )}
      </div>
    ) : (
      <div className="bg-white shadow-[0_4px_16px_rgb(0,0,0,0.04)] rounded-2xl p-3 flex items-center gap-3">
        <Flame size={16} className="text-[#007AFF] shrink-0" />
        <p className="text-sm text-gray-500">
          אין נתונים קודמים — כל משקל הוא שיא!
        </p>
      </div>
    )
}

export function SingleExerciseDots({
  currentEx,
  runtime,
  allSetsComplete,
}: {
  currentEx: SessionExercise
  runtime: ExerciseRuntime
  allSetsComplete: boolean
}) {
  const { warmupSets, setsCompleted } = runtime
  return (
      <div className="flex items-center gap-2 px-1">
        <span className="text-[11px] text-gray-400 me-1">סטים</span>
        {warmupSets.map((_, i) => (
          <div
            key={`w${i}`}
            className="w-3 h-3 rounded-full bg-gray-200 border border-gray-300 shrink-0"
            title={`חימום ${i + 1}`}
          />
        ))}
        {Array.from({ length: currentEx.targetSets }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "h-3 rounded-full transition-all duration-300 shrink-0",
              i < setsCompleted
                ? "w-5 bg-[#007AFF]"
                : i === setsCompleted && !allSetsComplete
                ? "w-3 bg-gray-200 border-2 border-[#007AFF] animate-pulse"
                : "w-3 bg-gray-200"
            )}
          />
        ))}
        <span className="text-xs text-gray-500 ms-1">
          {setsCompleted}/{currentEx.targetSets}
          {warmupSets.length > 0 && (
            <span className="text-gray-400 ms-1">
              +{warmupSets.length}ח
            </span>
          )}
        </span>
      </div>
  )
}

export function SingleExerciseInputs({ currentEx, runtime }: { currentEx: SessionExercise; runtime: ExerciseRuntime }) {
  const adjustWeight   = useGymStore((s) => s.adjustWeight)
  const adjustReps     = useGymStore((s) => s.adjustReps)
  const setWeight      = useGymStore((s) => s.setWeight)
  const setReps        = useGymStore((s) => s.setReps)
  const adjustDuration = useGymStore((s) => s.adjustDuration)
  const setDuration    = useGymStore((s) => s.setDuration)
  const { isDuration, duration, weight, reps } = runtime
  return isDuration ? (
        /* תרגיל איזומטרי — שניות × סטים במקום משקל × חזרות */
        <div className="flex gap-3">
          <StepperInput
            label="זמן החזקה (שניות)"
            value={duration}
            onAdjust={(delta) =>
              adjustDuration(currentEx.exerciseId, delta)
            }
            onSet={(v) => setDuration(currentEx.exerciseId, v)}
            step={5}
            min={5}
          />
        </div>
      ) : (
        <div className="flex gap-3">
          <StepperInput
            label={
              currentEx.trackingType === "reps_only" ||
              currentEx.equipment === "bodyweight"
                ? "משקל נוסף (ק\"ג)"
                : "משקל (ק\"ג)"
            }
            value={weight}
            onAdjust={(delta) =>
              adjustWeight(currentEx.exerciseId, delta)
            }
            onSet={(v) => setWeight(currentEx.exerciseId, v)}
            step={weightStepFor(currentEx)}
            min={0}
            isDecimal
          />
          <StepperInput
            label="חזרות"
            value={reps}
            onAdjust={(delta) =>
              adjustReps(currentEx.exerciseId, delta)
            }
            onSet={(v) => setReps(currentEx.exerciseId, v)}
            step={1}
            min={1}
          />
        </div>
      )
}

/** "Last time" hint shown under the inputs. */
export function SingleExercisePrevHint({ currentEx, isDuration }: { currentEx: SessionExercise; isDuration: boolean }) {
  if (!currentEx.previousPerformance) return null
  return (
        <p className="text-[11px] text-amber-600 text-center -mt-1">
          פעם קודמת:{" "}
          {isDuration && (currentEx.previousPerformance.topDurationSecs ?? 0) > 0 ? (
            `${currentEx.previousPerformance.topDurationSecs} שניות החזקה`
          ) : (
            <>{prevTopSetLabel(currentEx.previousPerformance)} חזרות</>
          )}
        </p>
  )
}
