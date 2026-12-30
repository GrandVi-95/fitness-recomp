"use client"

import { useState } from "react"
import { Loader2, Check, X, Mic, Lightbulb, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { useVoiceRecorder, formatVoiceTimer as formatTimer } from "@/hooks/useVoiceRecorder"
import type { DraftFoodItem, MealType, VoiceMeal } from "./types"

// ─────────────────────────────────────────────────────────────
// Voice log — record a spoken description of one or more meals, review the
// AI's per-item breakdown, then log every meal.
//
// Split into a state hook (useVoiceLogFlow) plus two views, because the mic
// button lives in the log card's tool row while the review card renders
// further down: <VoiceButton> and <VoiceMealsReview>.
// ─────────────────────────────────────────────────────────────

export function useVoiceLogFlow({ fetchToday }: { fetchToday: () => Promise<void> }) {
  const [voiceMeals,   setVoiceMeals]   = useState<VoiceMeal[] | null>(null)
  const [loggingVoice, setLoggingVoice] = useState(false)
  const [expandedVoiceInsight, setExpandedVoiceInsight] = useState<number | null>(null)

  const { voiceState, voiceTimer, voiceError, setVoiceError, handleVoiceClick } = useVoiceRecorder({
    unsupportedMessage: "הדפדפן אינו תומך בהקלטת שמע — נסה ב-Chrome או Safari",
    onAudio: async (audioBase64, mimeType, setError) => {
      const res  = await fetch("/api/ai/analyze-voice", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ audioBase64, mimeType }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "שגיאה בניתוח ההקלטה")
        return
      }
      setVoiceMeals(data.meals ?? [])
    },
  })

  const mapMealNameToType = (mealName: string): MealType => {
    if (mealName.includes("בוקר")) return "breakfast"
    if (mealName.includes("צהריים")) return "lunch"
    if (mealName.includes("ערב")) return "dinner"
    return "snack"
  }

  const updateVoiceMeal = (index: number, updates: Partial<VoiceMeal>) => {
    setVoiceMeals(prev =>
      prev ? prev.map((m, i) => (i === index ? { ...m, ...updates } : m)) : null,
    )
  }

  const updateVoiceMealItem = (mealIndex: number, itemIndex: number, updates: Partial<DraftFoodItem>) => {
    setVoiceMeals(prev =>
      prev ? prev.map((m, i) => i !== mealIndex ? m : {
        ...m,
        items: m.items.map((it, ii) => ii === itemIndex ? { ...it, ...updates } : it),
      }) : null,
    )
  }

  const handleLogAllMeals = async () => {
    if (!voiceMeals?.length) return
    setLoggingVoice(true)
    setVoiceError(null)
    // Track failures per meal: committed meals leave the review set immediately,
    // so a retry after a partial failure never double-logs what already saved.
    const failed: VoiceMeal[] = []
    for (const meal of voiceMeals) {
      try {
        const res = await fetch("/api/nutrition/log", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({
            mealType:    mapMealNameToType(meal.mealName),
            insight:     meal.insight,
            // One directItems entry per distinct food item, not one aggregated
            // entry per meal — keeps each ingredient independently editable/deletable.
            directItems: meal.items.map((it) => ({
              name:     it.name,
              quantity: it.quantity,
              unit:     it.unit,
              calories: it.calories,
              protein:  it.protein,
              carbs:    it.carbs,
              fat:      it.fat,
              sugar:        it.sugar ?? null,
              fiber:        it.fiber ?? null,
              saturatedFat: it.saturatedFat ?? null,
            })),
          }),
        })
        if (!res.ok) failed.push(meal)
      } catch {
        failed.push(meal)
      }
    }
    if (failed.length > 0) {
      setVoiceMeals(failed)
      setVoiceError(
        failed.length === voiceMeals.length
          ? "שגיאה ברישום הארוחות — נסה שוב"
          : `${failed.length} מתוך ${voiceMeals.length} ארוחות לא נרשמו — נסה שוב`,
      )
    } else {
      setVoiceMeals(null)
    }
    await fetchToday()
    setLoggingVoice(false)
  }

  return {
    voiceState,
    voiceTimer,
    voiceError,
    handleVoiceClick,
    voiceMeals,
    setVoiceMeals,
    loggingVoice,
    expandedVoiceInsight,
    setExpandedVoiceInsight,
    updateVoiceMeal,
    updateVoiceMealItem,
    handleLogAllMeals,
  }
}

export type VoiceLogFlowState = ReturnType<typeof useVoiceLogFlow>

export function VoiceButton({ flow, disabled }: { flow: VoiceLogFlowState; disabled: boolean }) {
  const { voiceState, voiceTimer, handleVoiceClick } = flow
  return (
    <button
      onClick={handleVoiceClick}
      disabled={disabled}
      className={cn(
        "flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium transition-colors border",
        voiceState === "recording"
          ? "bg-red-50 border-red-200 text-[#FF3B30] hover:bg-red-100"
          : voiceState === "processing"
          ? "bg-gray-50 border-gray-200 text-emerald-600 opacity-100 cursor-not-allowed"
          : "bg-gray-50 hover:bg-gray-100 border-gray-200 hover:border-violet-300 text-gray-500 hover:text-violet-600 disabled:opacity-40 disabled:cursor-not-allowed"
      )}
    >
      {voiceState === "recording" ? (
        <>
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
          {formatTimer(voiceTimer)}
        </>
      ) : voiceState === "processing" ? (
        <>
          <Loader2 size={13} className="animate-spin text-emerald-500" />
          מפענח...
        </>
      ) : (
        <>
          <Mic size={13} className="text-violet-500" />
          הקלטת קול
        </>
      )}
    </button>
  )
}

// Voice error + the per-meal / per-item review card with "log all".
export function VoiceMealsReview({ flow }: { flow: VoiceLogFlowState }) {
  const {
    voiceError,
    voiceMeals,
    setVoiceMeals,
    loggingVoice,
    expandedVoiceInsight,
    setExpandedVoiceInsight,
    updateVoiceMeal,
    updateVoiceMealItem,
    handleLogAllMeals,
  } = flow
  return (
    <>
      {voiceError && (
        <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2" dir="rtl">
          <AlertCircle size={13} className="shrink-0" />
          {voiceError}
        </div>
      )}

      {voiceMeals && voiceMeals.length > 0 && (
        <div className="bg-violet-50 border border-violet-100 rounded-xl p-3 space-y-2.5" dir="rtl">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-violet-600 font-semibold flex items-center gap-1.5">
              <Mic size={12} /> זוהו {voiceMeals.length} ארוחות
            </p>
            <button
              onClick={() => setVoiceMeals(null)}
              className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="סגור"
            >
              <X size={13} />
            </button>
          </div>
          {voiceMeals.map((meal, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={meal.mealName}
                  onChange={e => updateVoiceMeal(i, { mealName: e.target.value })}
                  className="flex-1 bg-transparent text-base font-semibold text-violet-600 focus:outline-none border-b border-violet-100 focus:border-violet-400 pb-0.5 transition-colors"
                  dir="rtl"
                />
                {meal.insight && (
                  <button
                    onClick={() => setExpandedVoiceInsight(v => (v === i ? null : i))}
                    className={cn(
                      "shrink-0 transition-colors",
                      expandedVoiceInsight === i ? "text-[#FF9500]" : "text-[#FF9500]/60 hover:text-[#FF9500]/80",
                    )}
                    aria-label="טיפ תזונתי מה-AI"
                    title={meal.insight}
                  >
                    <Lightbulb size={13} />
                  </button>
                )}
              </div>
              {expandedVoiceInsight === i && meal.insight && (
                <p className="text-[11px] text-[#FF9500] bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5" dir="rtl">
                  💡 {meal.insight}
                </p>
              )}
              {/* פריטים נפרדים — לא שורה אחת מסוכמת לכל הארוחה */}
              <div className="space-y-1.5">
                {meal.items.map((item, ii) => (
                  <div key={ii} className="bg-gray-50 rounded-lg p-2 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={item.name}
                        onChange={e => updateVoiceMealItem(i, ii, { name: e.target.value })}
                        className="flex-1 bg-transparent text-base font-medium text-gray-900 focus:outline-none border-b border-gray-200 focus:border-violet-400 pb-0.5 transition-colors"
                        dir="rtl"
                      />
                      <span className="text-[10px] text-gray-400 shrink-0">
                        {item.quantity}{item.unit}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] font-semibold">
                      <label className="flex items-center gap-0.5 text-orange-600">
                        <input
                          type="number"
                          value={item.calories}
                          onChange={e => updateVoiceMealItem(i, ii, { calories: Number(e.target.value) || 0 })}
                          className="w-12 bg-transparent text-orange-600 text-base font-semibold focus:outline-none text-center border-b border-orange-300 focus:border-orange-500"
                        />
                        קק&quot;ל
                      </label>
                      <label className="flex items-center gap-0.5 text-[#007AFF]">
                        <input
                          type="number"
                          value={item.protein}
                          onChange={e => updateVoiceMealItem(i, ii, { protein: Number(e.target.value) || 0 })}
                          className="w-10 bg-transparent text-[#007AFF] text-base font-semibold focus:outline-none text-center border-b border-blue-200 focus:border-[#007AFF]"
                        />
                        ג&apos; חלב&apos;
                      </label>
                      <label className="flex items-center gap-0.5 text-emerald-600">
                        <input
                          type="number"
                          value={item.carbs}
                          onChange={e => updateVoiceMealItem(i, ii, { carbs: Number(e.target.value) || 0 })}
                          className="w-10 bg-transparent text-emerald-600 text-base font-semibold focus:outline-none text-center border-b border-emerald-200 focus:border-emerald-500"
                        />
                        ג&apos; פחמ&apos;
                      </label>
                      <label className="flex items-center gap-0.5 text-amber-600">
                        <input
                          type="number"
                          value={item.fat}
                          onChange={e => updateVoiceMealItem(i, ii, { fat: Number(e.target.value) || 0 })}
                          className="w-10 bg-transparent text-amber-600 text-base font-semibold focus:outline-none text-center border-b border-amber-200 focus:border-amber-500"
                        />
                        ג&apos; שומן
                      </label>
                      <label className="flex items-center gap-0.5 text-pink-600">
                        <input
                          type="number"
                          value={item.sugar ?? ""}
                          placeholder="?"
                          onChange={e => updateVoiceMealItem(i, ii, {
                            sugar: e.target.value === "" ? null : Number(e.target.value) || 0,
                          })}
                          className="w-10 bg-transparent text-pink-600 text-base font-semibold focus:outline-none text-center border-b border-pink-200 focus:border-pink-500"
                        />
                        ג&apos; סוכר
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <button
            onClick={handleLogAllMeals}
            disabled={loggingVoice}
            className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-600/90 disabled:opacity-40 rounded-xl py-2.5 text-xs font-semibold text-white transition-colors"
          >
            {loggingVoice ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Check size={13} />
            )}
            {loggingVoice
              ? "רושם ארוחות..."
              : `רשום את כל הארוחות (${voiceMeals.length})`}
          </button>
        </div>
      )}
    </>
  )
}
