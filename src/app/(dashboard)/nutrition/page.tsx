"use client"

import { useState, useCallback, useRef } from "react"
import MealSuggester from "@/components/dashboard/MealSuggester"
import RecipePanel   from "@/components/dashboard/RecipePanel"
import ShakeModal    from "@/components/dashboard/ShakeModal"
import QuickAddModal from "@/components/dashboard/QuickAddModal"
import { Flame, Plus, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD, type MealType } from "@/components/nutrition/types"
import { useTodayNutrition } from "@/hooks/useTodayNutrition"
import MealList from "@/components/nutrition/MealList"
import PlannedMeals from "@/components/nutrition/PlannedMeals"
import DayTypeToggle from "@/components/nutrition/DayTypeToggle"
import CoffeeQuickLog from "@/components/nutrition/CoffeeQuickLog"
import { useVoiceLogFlow } from "@/components/nutrition/VoiceLogFlow"
import { useLabelScanFlow } from "@/components/nutrition/LabelScanFlow"
import NlpLogInput from "@/components/nutrition/NlpLogInput"

// Today's targets (training/rest adjusted) and the total-sugar reference come
// from GET /api/nutrition/today — the server is the single source of truth.

// ─────────────────────────────────────────────────────────────
// טבעת מאקרו — SVG
// ─────────────────────────────────────────────────────────────

function MacroRing({
  label,
  current,
  target,
  unit,
  color,
  size = "sm",
  glow = false,
}: {
  label: string
  current: number
  target: number
  unit: string
  color: string
  size?: "sm" | "lg"
  glow?: boolean
}) {
  const R = size === "lg" ? 44 : 30
  const SW = size === "lg" ? 7 : 5
  const dim = (R + SW + 4) * 2
  const CIRCUM = 2 * Math.PI * R
  const pct = Math.min((current / target) * 100, 100)
  const offset = CIRCUM * (1 - pct / 100)

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: dim, height: dim }}>
        <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`} className="-rotate-90">
          <circle cx={dim / 2} cy={dim / 2} r={R} fill="none" stroke="#F3F4F6" strokeWidth={SW} />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={R}
            fill="none"
            stroke={color}
            strokeWidth={SW}
            strokeLinecap="round"
            strokeDasharray={CIRCUM}
            strokeDashoffset={offset}
            style={{
              transition: "stroke-dashoffset 0.6s ease",
              filter: glow ? `drop-shadow(0 0 4px ${color})` : "none",
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(
              "font-black tabular-nums leading-none text-gray-900",
              size === "lg" ? "text-xl" : "text-sm"
            )}
          >
            {Math.round(pct)}%
          </span>
        </div>
      </div>
      <p className={cn("text-gray-400 font-medium", size === "lg" ? "text-xs" : "text-[10px]")}>
        {label}
      </p>
      <p className={cn("font-bold text-gray-900", size === "lg" ? "text-sm" : "text-[11px]")}>
        {Math.round(current)}
        <span className="text-gray-400 font-normal text-[10px]"> {unit}</span>
      </p>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// עמוד תזונה
// ─────────────────────────────────────────────────────────────

export default function NutritionPage() {
  const [nlpText, setNlpText] = useState("")
  const [selectedMeal, setSelectedMeal] = useState<MealType>("snack")

  const textareaRef  = useRef<HTMLTextAreaElement>(null)

  // Smart Protein Shake Builder
  const [shakeModalOpen, setShakeModalOpen] = useState(false)
  // Quick add: a meal by name + macros (typed, or pasted from ChatGPT)
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  // Training day / rest day toggle — persisted server-side per local day
  // (PUT /api/nutrition/day-plan); the initial value comes from /today.
  // null = not marked today → the server applies the AVERAGE-day targets
  const [isTrainingDay, setIsTrainingDay] = useState<boolean | null>(null)

  // ── שליפת נתוני היום (refetch on foreground, out-of-order safe) ──
  const { todayData, loading, fetchToday, updateTodayData: setTodayData } = useTodayNutrition((data) => {
    if (data.dayTypeSource === "unset") setIsTrainingDay(null)
    else if (typeof data.isTrainingDay === "boolean") setIsTrainingDay(data.isTrainingDay)
  })

  // Voice log (state + handlers; views rendered in the log card)
  const voice = useVoiceLogFlow({ fetchToday })

  // Nutrition label scanner (state + handlers; views rendered in the log card)
  const label = useLabelScanFlow({ selectedMeal, fetchToday })

  // Coffee quick-log error (shown under the header)
  const [coffeeError, setCoffeeError] = useState<string | null>(null)

  const handleUseSuggestion = useCallback((ingredientsText: string) => {
    setNlpText(ingredientsText)
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.scrollIntoView({ behavior: "smooth", block: "center" })
    })
  }, [])

  // Server-resolved targets for today (already training/rest adjusted)
  const targets     = todayData?.targets ?? { calories: 2600, protein: 185, carbs: 340, fat: 80 }
  const baseTargets = todayData?.baseTargets ?? targets
  const totals   = todayData?.totals  ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const byMealType = todayData?.byMealType ?? {}

  const calRemain  = targets.calories - totals.calories
  const protRemain = targets.protein  - totals.protein
  // End-of-day projection = eaten + planned. "Room" is what's left for
  // unplanned meals once the planned ones are eaten.
  const planned       = todayData?.planned ?? []
  const plannedTotals = todayData?.plannedTotals ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const roomCalories  = Math.round(calRemain - plannedTotals.calories)
  const roomProtein   = Math.round((protRemain - plannedTotals.protein) * 10) / 10
  const roomCarbs     = Math.round(targets.carbs - totals.carbs - plannedTotals.carbs)
  const roomFat       = Math.round((targets.fat - totals.fat - plannedTotals.fat) * 10) / 10
  // Total sugar (natural + added) vs. a calorie-scaled reference — guidance,
  // not a hard limit, so going over is shown in amber, never as an alarm.
  const sugarToday     = totals.sugar ?? 0
  const sugarReference = todayData?.sugarReferenceG ?? Math.round((targets.calories * 0.18) / 4)
  const sugarAbove     = sugarReference > 0 && sugarToday > sugarReference
  const sugarPct       = sugarReference > 0 ? Math.min((sugarToday / sugarReference) * 100, 100) : 0

  return (
    <div className="bg-[#F9FAFB] px-4 py-5 space-y-5 max-w-lg mx-auto">
      {/* ── כותרת ─────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">תזונה יומית</h1>
          <p className="text-sm text-gray-500 mt-0.5">מעקב מאקרו צמחוני</p>
        </div>

        {/* ── Coffee quick-log cluster ─────────────────────── */}
        <div className="relative flex items-center gap-1.5 mt-1">
          <button
            onClick={() => setQuickAddOpen(true)}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-gray-100 text-[#007AFF] hover:bg-gray-200 active:scale-95 transition-all duration-200"
            title="הוספה מהירה — שם ומאקרו (גם הדבקה מ-ChatGPT)"
            aria-label="הוספה מהירה"
          >
            <Plus size={17} />
          </button>
          <button
            onClick={() => setShakeModalOpen(true)}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-gray-100 text-violet-500 hover:bg-gray-200 active:scale-95 transition-all duration-200"
            title="שייק מהיר"
          >
            🥤
          </button>
          <CoffeeQuickLog onLogged={fetchToday} onError={setCoffeeError} />
        </div>
      </div>

      {coffeeError && (
        <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2" dir="rtl">
          <AlertCircle size={13} className="shrink-0" />
          {coffeeError}
        </div>
      )}

      {/* ── Toggle: יום אימון / יום מנוחה ─────────────────── */}
      <DayTypeToggle
        isTrainingDay={isTrainingDay}
        setIsTrainingDay={setIsTrainingDay}
        updateTodayData={setTodayData}
        hasData={!!todayData}
        targets={targets}
        baseTargets={baseTargets}
      />

      {/* ╔══════════════════════════════════════════════════╗
          ║            כרטיס סיכום מאקרו יומי               ║
          ╚══════════════════════════════════════════════════╝ */}
      <div className={cn(CARD, "p-6 space-y-4")}>
        {/* סרגל קלוריות */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-gray-900 font-semibold flex items-center gap-1.5">
              <Flame size={13} className="text-orange-500" />
              {totals.calories} קק&quot;ל
            </span>
            <span className={calRemain >= 0 ? "text-gray-400" : "text-[#FF3B30]"}>
              {calRemain >= 0 ? `נותרו ${calRemain}` : `ביתר ${Math.abs(calRemain)}`} קק&quot;ל
            </span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full transition-all duration-700"
              style={{ width: `${Math.min((totals.calories / targets.calories) * 100, 100)}%` }}
            />
            {plannedTotals.calories > 0 && (
              // Planned meals: a lighter, striped segment after what's eaten
              <div
                className="h-full bg-[repeating-linear-gradient(45deg,#fed7aa_0,#fed7aa_4px,#ffedd5_4px,#ffedd5_8px)] transition-all duration-700"
                style={{
                  width: `${Math.max(0, Math.min((plannedTotals.calories / targets.calories) * 100, 100 - (totals.calories / targets.calories) * 100))}%`,
                }}
                title="מתוכנן"
              />
            )}
          </div>
          <p className="text-[10px] text-gray-300 mt-1">
            יעד: {targets.calories} קק&quot;ל
            {plannedTotals.calories > 0 && ` · מפוספס = מתוכנן (${plannedTotals.calories} קק"ל)`}
          </p>
        </div>

        {/* טבעות מאקרו */}
        <div className="flex items-end justify-around pt-1">
          <div className="flex flex-col items-center gap-1">
            <div className="text-[10px] text-[#007AFF] font-bold mb-0.5">יעד עיקרי</div>
            <MacroRing
              label="חלבון"
              current={totals.protein}
              target={targets.protein}
              unit="גר'"
              color="#007AFF"
              size="lg"
              glow
            />
            <p className="text-[10px] text-[#007AFF] mt-0.5">
              {Math.max(0, Math.round(protRemain))} גר&apos; נותרו
            </p>
          </div>
          <div className="flex gap-4">
            <MacroRing
              label="פחמימות"
              current={totals.carbs}
              target={targets.carbs}
              unit="גר'"
              color="#22c55e"
              size="sm"
            />
            <MacroRing
              label="שומן"
              current={totals.fat}
              target={targets.fat}
              unit="גר'"
              color="#f59e0b"
              size="sm"
            />
          </div>
        </div>

        {/* סרגל סוכר */}
        <div className="pt-1">
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-gray-500 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
              סוכר כולל
            </span>
            <span className={sugarAbove ? "text-amber-600 font-semibold" : "text-gray-400"}>
              {totals.sugarComplete === false ? "≥" : ""}{Math.round(sugarToday)} / ~{sugarReference} גר&apos; (ייחוס)
            </span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
                sugarAbove ? "bg-amber-500" : "bg-amber-300"
              )}
              style={{ width: `${sugarPct}%` }}
            />
          </div>
          <p className="text-[10px] text-gray-300 mt-1" dir="rtl">
            סוכר כולל (טבעי + מוסף) מכל המקורות — ערך ייחוס, לא מגבלה
          </p>
        </div>
      </div>

      {/* ── תחזית סוף היום: נאכל + מתוכנן ───────────────── */}
      <PlannedMeals
        planned={planned}
        plannedTotals={plannedTotals}
        totals={totals}
        targets={targets}
        roomCalories={roomCalories}
        roomProtein={roomProtein}
        fetchToday={fetchToday}
      />

      {/* ╔══════════════════════════════════════════════════╗
          ║          קלט NLP — רישום מזון חופשי              ║
          ╚══════════════════════════════════════════════════╝ */}
      <NlpLogInput
        nlpText={nlpText}
        setNlpText={setNlpText}
        textareaRef={textareaRef}
        selectedMeal={selectedMeal}
        setSelectedMeal={setSelectedMeal}
        fetchToday={fetchToday}
        voice={voice}
        label={label}
      />

      {quickAddOpen && (
        <QuickAddModal
          mealType={selectedMeal}
          remaining={{ calories: roomCalories, protein: roomProtein }}
          onClose={() => setQuickAddOpen(false)}
          onLogged={fetchToday}
        />
      )}

      {shakeModalOpen && (
        <ShakeModal
          mealType={selectedMeal}
          onClose={() => setShakeModalOpen(false)}
          onLogged={async () => {
            setShakeModalOpen(false)
            await fetchToday()
          }}
          onScanLabel={() => label.setLabelModalOpen(true)}
        />
      )}

      {/* ── מתכונים שמורים ───────────────────────────────── */}
      <RecipePanel selectedMeal={selectedMeal} onLogSuccess={fetchToday} />

      {/* ── הצעת ארוחה ───────────────────────────────────── */}
      <MealSuggester
        // What's left AFTER today's planned meals — so a suggestion fills
        // the real gap instead of double-booking the planned dinner.
        remaining={{
          calories: Math.max(0, roomCalories),
          protein:  Math.max(0, roomProtein),
          carbs:    Math.max(0, roomCarbs),
          fats:     Math.max(0, roomFat),
        }}
        onUseSuggestion={handleUseSuggestion}
      />

      <MealList
        byMealType={byMealType}
        loading={loading}
        updateTodayData={setTodayData}
        fetchToday={fetchToday}
        onAddToMeal={(type) => {
          setSelectedMeal(type)
          document
            .querySelector<HTMLTextAreaElement>('textarea[placeholder="מה אכלת?"]')
            ?.focus()
        }}
      />

      <div className="h-2" />
    </div>
  )
}
