"use client"

import { Dumbbell, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Goal } from "@/utils/nutrition-math"
import { CARD, ACTIVITY_LEVELS, GOAL_OPTIONS, type SettingsData } from "./settingsForm"
import { FieldLabel, NumberInput } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function BodySection({ form, set, data }: { form: SettingsForm; set: SetField; data: SettingsData }) {
  const { weight, height, age, gender, activityMultiplier, goal, trainingDaysPerWeek } = form
  const setWeight = (v: number) => set("weight", v) // reducer marks weightDirty
  const setHeight = (v: number) => set("height", v)
  const setAge = (v: number) => set("age", v)
  const setGender = (v: string) => set("gender", v)
  const setActivityMultiplier = (v: number) => set("activityMultiplier", v)
  const setGoal = (v: Goal) => set("goal", v)
  const setTrainingDaysPerWeek = (v: number) => set("trainingDaysPerWeek", v)
  return (
    <section className={cn(CARD, "p-4 space-y-4")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Dumbbell size={15} className="text-teal-500" /> פרופיל גוף
      </h2>
      <p className="text-[11px] text-gray-500 -mt-1">
        ערכים אלו מחשבים את יעדי הקלוריות והחלבון שלך אוטומטית.
      </p>

      {/* Weight + Height row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <FieldLabel>משקל (ק&quot;ג)</FieldLabel>
          <NumberInput
            value={weight}
            onChange={setWeight}
            min={30}
            max={300}
            step={0.1}
            unit='ק"ג'
          />
          <p className="text-[10px] text-gray-300">
            {data.latestWeight
              ? `נמדד לאחרונה: ${data.latestWeight}${data.trendWeight ? ` · ממוצע 7 ימים: ${data.trendWeight}` : ""}`
              : "לא נמדד עדיין"}
          </p>
        </div>
        <div className="space-y-1.5">
          <FieldLabel>גובה (ס&quot;מ)</FieldLabel>
          <NumberInput value={height} onChange={setHeight} min={120} max={230} unit='ס"מ' />
        </div>
      </div>

      {/* Age + Gender row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <FieldLabel>גיל</FieldLabel>
          <NumberInput value={age} onChange={setAge} min={14} max={100} unit="שנה" />
        </div>
        <div className="space-y-1.5">
          <FieldLabel>מין</FieldLabel>
          <div className="relative">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full appearance-none bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:border-[#007AFF]"
            >
              <option value="male">זכר</option>
              <option value="female">נקבה</option>
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Activity multiplier */}
      <div className="space-y-1.5">
        <FieldLabel>רמת פעילות</FieldLabel>
        <div className="relative">
          <select
            value={activityMultiplier}
            onChange={(e) => setActivityMultiplier(Number(e.target.value))}
            className="w-full appearance-none bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:border-[#007AFF]"
          >
            {ACTIVITY_LEVELS.map((lvl) => (
              <option key={lvl.value} value={lvl.value}>
                {lvl.label}
              </option>
            ))}
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      {/* Goal */}
      <div className="space-y-1.5">
        <FieldLabel>מטרה</FieldLabel>
        <div className="grid grid-cols-3 gap-2">
          {GOAL_OPTIONS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGoal(g.value)}
              className={cn(
                "rounded-2xl px-2 py-2.5 text-xs font-medium transition-colors",
                goal === g.value ? "bg-black text-white" : "bg-gray-50 text-gray-600 border border-gray-200",
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-500">{GOAL_OPTIONS.find((g) => g.value === goal)?.hint}</p>
      </div>

      {/* Training days per week */}
      <div className="space-y-1.5">
        <FieldLabel>ימי אימון בשבוע (מתוכנן)</FieldLabel>
        <NumberInput value={trainingDaysPerWeek} onChange={setTrainingDaysPerWeek} min={0} max={7} unit="ימים" />
        <p className="text-[11px] text-gray-500">
          ימי מנוחה מקבלים ~10% פחות קלוריות, וההפרש עובר לימי האימון — כך שסך השבוע נשאר זהה ליעד.
        </p>
      </div>
    </section>
  )
}
