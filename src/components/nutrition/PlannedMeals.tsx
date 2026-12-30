"use client"

import { useState } from "react"
import { Loader2, Check, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiJson, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { MEALS, CARD, type MacroTotals, type PlannedMeal } from "./types"

type Macros = { calories: number; protein: number; carbs: number; fat: number }

// ─────────────────────────────────────────────────────────────
// תחזית סוף היום: נאכל + מתוכנן — ארוחות מתוכננות עם אישור / מחיקה
// ─────────────────────────────────────────────────────────────

export default function PlannedMeals({
  planned,
  plannedTotals,
  totals,
  targets,
  roomCalories,
  roomProtein,
  fetchToday,
}: {
  planned: PlannedMeal[]
  plannedTotals: Macros
  totals: Macros
  targets: MacroTotals
  roomCalories: number
  roomProtein: number
  fetchToday: () => Promise<void>
}) {
  const { showToast } = useToast()
  // ── ארוחות מתוכננות: אישור / מחיקה ─────────────────────
  const [plannedBusy, setPlannedBusy] = useState<string | null>(null)
  const handleConfirmPlanned = async (logId: string) => {
    setPlannedBusy(logId)
    try {
      await apiJson(`/api/nutrition/logs/${logId}`, "PATCH", { status: "eaten" })
      await fetchToday()
    } catch (e) {
      showToast({ title: "הסימון נכשל", subtitle: errorMessage(e), variant: "error" })
    } finally {
      setPlannedBusy(null)
    }
  }
  const handleDeletePlanned = async (logId: string) => {
    setPlannedBusy(logId)
    try {
      await apiJson(`/api/nutrition/logs/${logId}`, "DELETE")
      await fetchToday()
    } catch (e) {
      showToast({ title: "המחיקה נכשלה", subtitle: errorMessage(e), variant: "error" })
    } finally {
      setPlannedBusy(null)
    }
  }

  if (planned.length === 0) return null

  return (
    <div className={cn(CARD, "p-5 space-y-3")} dir="rtl">
      <p className="text-sm font-semibold text-gray-900">תחזית לסוף היום</p>
      <div className="text-xs text-gray-600 space-y-1">
        <div className="flex justify-between">
          <span>נאכל עד עכשיו</span>
          <span>{totals.calories} קק&quot;ל · {Math.round(totals.protein)} גר&apos; חלבון</span>
        </div>
        <div className="flex justify-between">
          <span>+ מתוכנן</span>
          <span>{plannedTotals.calories} קק&quot;ל · {Math.round(plannedTotals.protein)} גר&apos; חלבון</span>
        </div>
        <div className="flex justify-between font-semibold text-gray-900 border-t border-gray-100 pt-1">
          <span>= סוף היום</span>
          <span>
            {totals.calories + plannedTotals.calories} / {targets.calories} קק&quot;ל ·{" "}
            {Math.round(totals.protein + plannedTotals.protein)} / {targets.protein} גר&apos;
          </span>
        </div>
      </div>
      <p
        className={cn(
          "text-xs rounded-xl px-3 py-2",
          roomCalories < -100 ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-[#007AFF]",
        )}
      >
        {roomCalories >= 100
          ? `נשאר מקום לעוד ~${roomCalories} קק"ל${roomProtein > 5 ? `, מתוכם ~${Math.round(roomProtein)} גר' חלבון` : ""} — למשל ארוחת ביניים או שייק.`
          : roomCalories >= -100
            ? `התוכנית סוגרת את היום בדיוק סביב היעד${roomProtein > 10 ? ` — רק חסרים עוד ~${Math.round(roomProtein)} גר' חלבון` : ""}.`
            : `לפי התוכנית תסיים ~${Math.abs(roomCalories)} קק"ל מעל היעד — אפשר להקטין מנה או לוותר על חטיף.`}
      </p>
      <div className="space-y-1.5">
        {planned.map((m) => (
          <div key={m.logId} className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2">
            <span className="text-xs text-gray-400 shrink-0">
              {MEALS.find((x) => x.type === m.mealType)?.emoji ?? "🍽️"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-gray-700 truncate">{m.name}</p>
              <p className="text-[10px] text-gray-400">
                {m.totals.calories} קק&quot;ל · {Math.round(m.totals.protein)} גר&apos; חלבון · מתוכנן
              </p>
            </div>
            <button
              onClick={() => handleConfirmPlanned(m.logId)}
              disabled={plannedBusy === m.logId}
              className="shrink-0 flex items-center gap-1 rounded-full bg-[#34C759] text-white text-[11px] font-semibold px-2.5 py-1 disabled:opacity-50"
              aria-label="סמן כנאכל"
            >
              {plannedBusy === m.logId ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
              אכלתי
            </button>
            <button
              onClick={() => handleDeletePlanned(m.logId)}
              disabled={plannedBusy === m.logId}
              className="shrink-0 p-1 text-gray-300 hover:text-[#FF3B30]"
              aria-label="מחק מהתוכנית"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      <p className="text-[10px] text-gray-300">
        ארוחה מתוכננת לא נספרת בסיכומים ובדוחות עד שתסמן ✓. תוכנית שלא אושרה פוקעת בסוף היום.
      </p>
    </div>
  )
}
