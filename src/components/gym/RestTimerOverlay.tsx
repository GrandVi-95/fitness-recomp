"use client"

import { useEffect, useRef } from "react"
import { CheckCircle2, SkipForward, Plus, Minus, Zap } from "lucide-react"
import { useRestTimer } from "@/hooks/useRestTimer"
import { useGymStore } from "@/store/gymStore"
import { cn } from "@/lib/utils"
import { groupIntoItems, itemStartIndices } from "@/lib/superset"
import { playRestBeep } from "@/hooks/useRestBeep"

// גיאומטריית טבעת SVG
const R = 54
const CIRCUMFERENCE = 2 * Math.PI * R  // ≈ 339.3

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

export default function RestTimerOverlay() {
  const { secondsRemaining, percentRemaining, isFinished } = useRestTimer()
  const {
    skipRest,
    adjustRestDuration,
    lastLoggedSetInfo,
    currentExIdx,
    exercises,
    loggedSets,
  } = useGymStore()

  // רטט עדין כשהטיימר מסתיים (Android) + צפצוף קצר (iOS — אין שם vibrate;
  // ה-AudioContext נפתח בהקשה קודמת, ראה useRestBeepUnlock)
  const hasVibratedRef = useRef(false)
  useEffect(() => {
    if (isFinished && !hasVibratedRef.current) {
      hasVibratedRef.current = true
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([200, 100, 200])
      }
      playRestBeep()
    }
    if (!isFinished) hasVibratedRef.current = false
  }, [isFinished])

  // "Next up" must skip over the current item's second exercise (if it's a
  // super-set pair) and describe the next ITEM, not just the next raw index.
  const items = groupIntoItems(exercises)
  const starts = itemStartIndices(exercises)
  const currentItemPos = starts.indexOf(currentExIdx)
  const nextItem = currentItemPos >= 0 ? items[currentItemPos + 1] : undefined
  const nextExercises = nextItem
    ? nextItem.type === "superset" ? nextItem.exercises : [nextItem.exercise]
    : []
  const nextName = nextExercises.map((e) => e.name).join(" 🔗 ")
  const nextMeta = nextExercises.map((e) => `${e.targetSets} × ${e.targetReps}`).join(" · ")

  // צבע משתנה לפי זמן שנותר
  const ringColor = isFinished
    ? "#34C759"
    : secondsRemaining > 45
    ? "#007AFF"
    : secondsRemaining > 20
    ? "#FF9500"
    : "#FF3B30"

  const strokeDashoffset = CIRCUMFERENCE * (1 - percentRemaining)

  // כמה סטים עבודה נותרו לפריט הנוכחי (תרגיל בודד, או שני חלקי סופר-סט)
  const currentItem = currentItemPos >= 0 ? items[currentItemPos] : undefined
  const currentItemExercises = currentItem
    ? currentItem.type === "superset" ? currentItem.exercises : [currentItem.exercise]
    : []
  const currentItemName = currentItemExercises.map((e) => e.name).join(" 🔗 ")
  const setsRemaining = Math.max(
    0,
    ...currentItemExercises.map((ex) => {
      const workingSets = (loggedSets[ex.exerciseId] ?? []).filter((s) => !s.isWarmup)
      return ex.targetSets - workingSets.length
    }),
  )

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F9FAFB] px-6">
      {/* באנר אישור סט */}
      <div
        className={cn(
          "flex items-center gap-2 mb-3 px-4 py-2 rounded-full",
          isFinished
            ? "bg-green-50 text-[#34C759]"
            : "bg-blue-50 text-[#007AFF]"
        )}
      >
        <CheckCircle2 size={16} strokeWidth={2.5} />
        <span className="text-sm font-semibold">
          {lastLoggedSetInfo
            ? `סט ${lastLoggedSetInfo.setNumber} נרשם${lastLoggedSetInfo.isWarmup ? " (חימום)" : ""}`
            : "סט נרשם"}
        </span>
      </div>

      {/* פרטי הסט האחרון */}
      {lastLoggedSetInfo && (
        <p className="text-gray-500 text-sm mb-8 text-center">
          {lastLoggedSetInfo.exerciseName}
          {" · "}
          {lastLoggedSetInfo.durationSecs ? (
            <span className="text-gray-900 font-semibold">
              {lastLoggedSetInfo.durationSecs} שניות החזקה
            </span>
          ) : (
            <>
              <span className="text-gray-900 font-semibold">
                {lastLoggedSetInfo.weightKg > 0
                  ? `${lastLoggedSetInfo.weightKg} ק"ג`
                  : "BW"}
              </span>
              {" × "}
              <span className="text-gray-900 font-semibold">
                {lastLoggedSetInfo.reps} חזרות
              </span>
            </>
          )}
        </p>
      )}

      {/* ── טבעת טיימר SVG ──────────────────────────────────── */}
      <div className="relative mb-8" style={{ width: 148, height: 148 }}>
        <svg
          width="148"
          height="148"
          viewBox="0 0 128 128"
          className="-rotate-90"
        >
          {/* מסלול */}
          <circle
            cx="64"
            cy="64"
            r={R}
            fill="none"
            stroke="#F3F4F6"
            strokeWidth="10"
          />
          {/* טבעת התקדמות */}
          <circle
            cx="64"
            cy="64"
            r={R}
            fill="none"
            stroke={ringColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            style={{
              transition: "stroke-dashoffset 0.25s linear, stroke 0.4s ease",
              filter: isFinished ? `drop-shadow(0 0 6px ${ringColor})` : "none",
            }}
          />
        </svg>

        {/* תוכן מרכזי */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {isFinished ? (
            <>
              <Zap size={28} className="text-[#34C759] mb-1" fill="currentColor" />
              <span className="text-sm font-bold text-[#34C759]">קדימה!</span>
            </>
          ) : (
            <>
              <span
                className="text-4xl font-black tabular-nums leading-none"
                style={{ color: ringColor }}
              >
                {formatTime(secondsRemaining)}
              </span>
              <span className="text-xs text-gray-400 mt-1 tracking-widest uppercase">
                מנוחה
              </span>
            </>
          )}
        </div>
      </div>

      {/* כפתורי כוונון + דילוג */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => adjustRestDuration(-15)}
          aria-label="הפחת 15 שניות מנוחה"
          className="flex items-center gap-1 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-sm font-medium text-gray-600 transition-colors"
        >
          <Minus size={14} /> 15 שנ&apos;
        </button>

        <button
          onClick={skipRest}
          className={cn(
            "flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-colors",
            isFinished
              ? "bg-[#34C759] hover:opacity-90 text-white"
              : "bg-gray-200 hover:bg-gray-300 text-gray-700"
          )}
        >
          <SkipForward size={16} />
          {isFinished ? "← סט הבא" : "דלג על מנוחה"}
        </button>

        <button
          onClick={() => adjustRestDuration(30)}
          aria-label="הוסף 30 שניות מנוחה"
          className="flex items-center gap-1 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-sm font-medium text-gray-600 transition-colors"
        >
          <Plus size={14} /> 30 שנ&apos;
        </button>
      </div>

      {/* רמז הקשרי — מה הבא */}
      <div className="text-center space-y-1">
        {setsRemaining > 0 ? (
          <p className="text-xs text-gray-400">
            נותרו {setsRemaining} {setsRemaining === 1 ? "סט" : "סטים"} עבור{" "}
            <span className="text-gray-700">{currentItemName}</span>
          </p>
        ) : nextItem ? (
          <p className="text-xs text-gray-400">
            הבא:{" "}
            <span className="text-gray-700 font-medium">{nextName}</span>
            {" · "}
            {nextMeta}
          </p>
        ) : (
          <p className="text-xs text-gray-400">
            תרגיל אחרון — סיים בכוח!
          </p>
        )}
      </div>
    </div>
  )
}
