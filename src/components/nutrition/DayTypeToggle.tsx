"use client"

import { useState } from "react"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import type { MacroTotals, TodayData } from "./types"

// ─────────────────────────────────────────────────────────────
// Toggle: יום אימון / יום מנוחה — persisted server-side per local day
// (PUT /api/nutrition/day-plan). null = not marked today → the server
// applies the AVERAGE-day targets.
// ─────────────────────────────────────────────────────────────

export default function DayTypeToggle({
  isTrainingDay,
  setIsTrainingDay,
  updateTodayData,
  hasData,
  targets,
  baseTargets,
}: {
  isTrainingDay: boolean | null
  setIsTrainingDay: (val: boolean | null) => void
  updateTodayData: (updater: (prev: TodayData | null) => TodayData | null) => void
  hasData: boolean
  targets: MacroTotals
  baseTargets: MacroTotals
}) {
  const [dayPlanSaving, setDayPlanSaving] = useState(false)
  const [dayPlanError,  setDayPlanError]  = useState<string | null>(null)

  // Optimistic toggle; the server resolves today's targets for the new day
  // type, and a failed save reverts the switch.
  const handleToggleTrainingDay = async (val: boolean) => {
    if (val === isTrainingDay || dayPlanSaving) return
    const previous = isTrainingDay
    setIsTrainingDay(val)
    setDayPlanSaving(true)
    setDayPlanError(null)
    try {
      const res = await fetch("/api/nutrition/day-plan", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ isTrainingDay: val }),
      })
      if (!res.ok) throw new Error(`day-plan ${res.status}`)
      const data = (await res.json()) as {
        isTrainingDay:   boolean
        targets:         MacroTotals
        baseTargets:     MacroTotals
        sugarReferenceG: number
      }
      setIsTrainingDay(data.isTrainingDay)
      updateTodayData((prev) => prev ? {
        ...prev,
        targets:         data.targets,
        baseTargets:     data.baseTargets,
        isTrainingDay:   data.isTrainingDay,
        sugarReferenceG: data.sugarReferenceG,
      } : prev)
    } catch {
      setIsTrainingDay(previous)
      setDayPlanError("שמירת סוג היום נכשלה — נסה שוב")
    } finally {
      setDayPlanSaving(false)
    }
  }

  return (
    <>
    {/* ── Toggle: יום אימון / יום מנוחה ─────────────────── */}
    <div className="flex items-center gap-2 bg-gray-100 rounded-2xl p-1.5" dir="rtl">
      <button
        onClick={() => handleToggleTrainingDay(true)}
        disabled={dayPlanSaving}
        aria-pressed={isTrainingDay === true}
        className={cn(
          "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
          isTrainingDay === true
            ? "bg-[#007AFF] text-white shadow-lg shadow-blue-500/25"
            : "text-gray-400 hover:text-gray-600",
        )}
      >
        <span>🏋️</span> יום אימון
      </button>
      <button
        onClick={() => handleToggleTrainingDay(false)}
        disabled={dayPlanSaving}
        aria-pressed={isTrainingDay === false}
        className={cn(
          "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
          isTrainingDay === false
            ? "bg-black text-white shadow-lg shadow-black/10"
            : "text-gray-400 hover:text-gray-600",
        )}
      >
        <span>🛌</span> יום מנוחה
      </button>
    </div>
    {dayPlanError && (
      <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2 -mt-3" dir="rtl">
        <AlertCircle size={13} className="shrink-0" />
        {dayPlanError}
      </div>
    )}
    {hasData && isTrainingDay === null && (
      <p className="text-[11px] text-gray-400 text-center -mt-3" dir="rtl">
        היום לא סומן — מוצגים יעדי יום ממוצע ({baseTargets.calories} קק&quot;ל). סמן אימון/מנוחה לחלוקה השבועית.
      </p>
    )}
    {hasData && targets.calories !== baseTargets.calories && (
      <p className="text-[11px] text-gray-400 text-center -mt-3" dir="rtl">
        {isTrainingDay ? "יום אימון" : "יום מנוחה"}: {targets.calories} קק&quot;ל (ממוצע שבועי {baseTargets.calories}) · חלבון נשמר מלא
      </p>
    )}
    </>
  )
}
