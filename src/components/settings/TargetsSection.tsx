"use client"

import { useMemo } from "react"
import { Target, Flame, Calculator } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  calculateBMR,
  calculateTDEE,
  calculateCurrentTarget,
  calculateAutoProtein,
  calculateTargetCarbs,
  resolveFatForBudget,
  GOAL_ENERGY_FACTOR,
} from "@/utils/nutrition-math"
import { resolveAutoProtein } from "@/lib/nutrition"
import { CARD, GOAL_OPTIONS, type SettingsData } from "./settingsForm"
import { FieldLabel, NumberInput, Toggle, AutoBadge } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function TargetsSection({ form, set, data }: { form: SettingsForm; set: SetField; data: SettingsData }) {
  const {
    weight, weightDirty, height, age, gender, activityMultiplier, goal,
    calorieAdjustmentOffset, autoCalorieGoal, autoProtein, manualCalories, manualProtein,
  } = form
  const setAutoCalorieGoal = (v: boolean) => set("autoCalorieGoal", v)
  const setAutoProtein = (v: boolean) => set("autoProtein", v)
  const setManualCalories = (v: number) => set("manualCalories", v)
  const setManualProtein = (v: number) => set("manualProtein", v)

  // ── Live-calculated targets (instant preview as body-profile fields change) ──

  // The server computes targets off the 7-day TREND weight; preview the same
  // number unless the user is typing a new weigh-in.
  const calcWeight = weightDirty ? weight : (data.trendWeight ?? weight)

  const { bmr, tdee, currentTarget } = useMemo(() => {
    const w = calcWeight > 0 ? calcWeight : 0
    const bmr  = w > 0 ? calculateBMR(w, height, age, gender) : 0
    const tdee = bmr  > 0 ? calculateTDEE(bmr, activityMultiplier) : 0
    const currentTarget = tdee > 0 ? calculateCurrentTarget(tdee, calorieAdjustmentOffset, goal, bmr) : 0
    return { bmr, tdee, currentTarget }
  }, [calcWeight, height, age, gender, activityMultiplier, calorieAdjustmentOffset, goal])

  // Auto calories = (TDEE x goal factor) + the bounded check-in offset. Fat
  // is weight-based (0.9 g/kg, stepped down toward 0.6 g/kg only if needed);
  // carbs are the remainder. These are the AVERAGE-day targets — training
  // and rest days are redistributed around them, keeping the weekly total.
  const effectiveCalories = autoCalorieGoal ? currentTarget : manualCalories
  // Auto protein uses the SAME formula as the server (resolveAutoProtein):
  // 2.2 g/kg, capped so protein + the fat floor fit the calorie target shown.
  const uncappedProteinG = calcWeight > 0 ? calculateAutoProtein(calcWeight) : 0
  const autoProteinG = calcWeight > 0
    ? (effectiveCalories > 0 ? resolveAutoProtein(calcWeight, effectiveCalories) : uncappedProteinG)
    : 0
  const proteinCapped = autoProteinG < uncappedProteinG
  const effectiveProtein  = autoProtein     ? autoProteinG  : manualProtein
  const effectiveFats     = calcWeight > 0 && effectiveCalories > 0
    ? resolveFatForBudget(effectiveCalories, effectiveProtein, calcWeight)
    : 0
  const effectiveCarbs    = effectiveCalories > 0 && effectiveFats > 0
    ? calculateTargetCarbs(effectiveCalories, effectiveProtein, effectiveFats)
    : 0
  const macrosInfeasible  =
    effectiveCalories > 0 && effectiveProtein * 4 + effectiveFats * 9 > effectiveCalories

  return (
    <section className={cn(CARD, "p-4 space-y-5")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Target size={15} className="text-[#007AFF]" /> יעדי תזונה יומיים
      </h2>

      {/* ─── Calories ───────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-900">קלוריות — חישוב אוטומטי</p>
            <p className="text-[11px] text-gray-500">Mifflin-St Jeor TDEE מהפרופיל שלמעלה</p>
          </div>
          <Toggle enabled={autoCalorieGoal} onChange={setAutoCalorieGoal} label="חישוב קלוריות אוטומטי" />
        </div>

        {autoCalorieGoal ? (
          <div className="rounded-xl border border-[#007AFF]/30 bg-blue-50 p-3 space-y-2">
            {/* Main value */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame size={16} className="text-[#FF9500]" />
                <div>
                  <p className="text-[11px] text-gray-500">יעד קלוריות מחושב ליום ממוצע ({GOAL_OPTIONS.find((g) => g.value === goal)?.label})</p>
                  <p className="text-2xl font-black text-[#FF9500] leading-none">
                    {currentTarget > 0 ? currentTarget.toLocaleString() : "—"}
                    <span className="text-sm font-normal text-gray-400"> קק&quot;ל</span>
                  </p>
                </div>
              </div>
              <AutoBadge />
            </div>

            {/* Formula breakdown */}
            {bmr > 0 && (
              <div className="border-t border-blue-100 pt-2 space-y-1">
                <p className="text-[10px] text-gray-300 font-mono">
                  BMR = (10×{weight}) + (6.25×{height}) − (5×{age}) {gender === "female" ? "− 161" : "+ 5"} = <span className="text-gray-400">{bmr.toLocaleString()}</span>
                </p>
                <p className="text-[10px] text-gray-300 font-mono">
                  TDEE = {bmr.toLocaleString()} × {activityMultiplier} = <span className="text-gray-400">{tdee.toLocaleString()}</span>
                </p>
                <p className="text-[10px] text-gray-300 font-mono">
                  יעד = TDEE × {GOAL_ENERGY_FACTOR[goal].toFixed(2)}{" "}
                  {calorieAdjustmentOffset !== 0
                    ? `${calorieAdjustmentOffset > 0 ? "+" : "−"} ${Math.abs(calorieAdjustmentOffset)} (תיקון בדיקה)`
                    : ""}
                  {" "}= <span className="text-[#FF9500] font-semibold">{currentTarget.toLocaleString()}</span>
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <FieldLabel>קלוריות יומיות (קק&quot;ל)</FieldLabel>
            <NumberInput
              value={manualCalories}
              onChange={setManualCalories}
              min={1000}
              max={6000}
              step={50}
              unit='קק"ל'
            />
          </div>
        )}
      </div>

      <div className="h-px bg-gray-100" />

      {/* ─── Protein ────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-900">חלבון — חישוב אוטומטי</p>
            <p className="text-[11px] text-gray-500">
              משקל × 2.2{" "}
              {calcWeight > 0 ? `(${calcWeight} ק"ג → ${autoProteinG} גר')` : "(הזן משקל)"}
              {proteinCapped && " · מוגבל לפי יעד הקלוריות"}
            </p>
          </div>
          <Toggle enabled={autoProtein} onChange={setAutoProtein} label="חישוב חלבון אוטומטי" />
        </div>

        <div
          className={cn(
            "flex items-center justify-between px-4 py-3 rounded-xl border",
            autoProtein
              ? "border-violet-200 bg-violet-50"
              : "border-gray-200 bg-gray-50",
          )}
        >
          <div className="flex items-center gap-2">
            <Calculator size={16} className={autoProtein ? "text-violet-500" : "text-gray-400"} />
            <div>
              <p className="text-[11px] text-gray-500">
                {autoProtein ? "יעד חלבון מחושב" : "יעד חלבון ידני"}
              </p>
              <p className="text-2xl font-black text-violet-600 leading-none">
                {effectiveProtein}
                <span className="text-sm font-normal text-gray-400"> גר&apos;</span>
              </p>
            </div>
          </div>
          {autoProtein && <AutoBadge />}
        </div>

        {!autoProtein && (
          <div className="space-y-1.5">
            <FieldLabel>חלבון יומי (גר&apos;)</FieldLabel>
            <NumberInput
              value={manualProtein}
              onChange={setManualProtein}
              min={30}
              max={400}
              unit="גר'"
            />
          </div>
        )}
      </div>

      {/* ─── Combined summary ────────────────────────────── */}
      <div className="rounded-xl bg-gray-50 px-3 py-2.5 flex items-center justify-between text-xs">
        <span className="text-gray-400">יעד פעיל</span>
        <span className="font-semibold text-gray-900">
          {effectiveCalories > 0 ? `${effectiveCalories.toLocaleString()} קק"ל` : "—"}
          {" · "}
          {effectiveProtein > 0 ? `${effectiveProtein} גר' חלבון` : "—"}
        </span>
      </div>

      {/* ─── Macro breakdown ─────────────────────────────── */}
      {effectiveCalories > 0 && (
        <div className="rounded-xl bg-gray-50 px-3 py-3 space-y-2.5">
          <p className="text-[11px] text-gray-400 font-medium flex items-center gap-1.5">
            <Flame size={11} className="text-[#FF9500]" /> פירוט מאקרו יומי
          </p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white rounded-lg py-2">
              <p className="text-[10px] text-gray-400 mb-0.5">חלבון</p>
              <p className="text-sm font-bold text-violet-600">
                {effectiveProtein}
                <span className="text-[10px] font-normal text-gray-400"> גר&apos;</span>
              </p>
              <p className="text-[10px] text-gray-300">{effectiveProtein * 4} קק&quot;ל</p>
            </div>
            <div className="bg-white rounded-lg py-2">
              <p className="text-[10px] text-gray-400 mb-0.5">פחמימות</p>
              <p className="text-sm font-bold text-[#34C759]">
                {effectiveCarbs}
                <span className="text-[10px] font-normal text-gray-400"> גר&apos;</span>
              </p>
              <p className="text-[10px] text-gray-300">{effectiveCarbs * 4} קק&quot;ל</p>
            </div>
            <div className="bg-white rounded-lg py-2">
              <p className="text-[10px] text-gray-400 mb-0.5">שומן</p>
              <p className="text-sm font-bold text-[#FF9500]">
                {effectiveFats}
                <span className="text-[10px] font-normal text-gray-400"> גר&apos;</span>
              </p>
              <p className="text-[10px] text-gray-300">{effectiveFats * 9} קק&quot;ל</p>
            </div>
          </div>
          <div className="border-t border-gray-200 pt-2 text-center">
            <p className="text-[10px] text-gray-300">
              סה&quot;כ: {effectiveProtein * 4 + effectiveCarbs * 4 + effectiveFats * 9} קק&quot;ל מתוך {effectiveCalories.toLocaleString()} יעד
            </p>
            {macrosInfeasible && (
              <p className="text-[11px] text-[#FF3B30] mt-1">
                החלבון והשומן לבדם חורגים מיעד הקלוריות — העלה את הקלוריות או הורד את החלבון.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
