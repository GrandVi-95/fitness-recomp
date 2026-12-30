"use client"

import { Bell } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD } from "./settingsForm"
import { Toggle } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function DisplaySection({ form, set }: { form: SettingsForm; set: SetField }) {
  const { showWeeklySummary, smartAlertsEnabled } = form
  const setShowWeeklySummary = (v: boolean) => set("showWeeklySummary", v)
  const setSmartAlertsEnabled = (v: boolean) => set("smartAlertsEnabled", v)
  return (
    <section className={cn(CARD, "p-4 space-y-4")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Bell size={15} className="text-[#007AFF]" /> תצוגה והתראות
      </h2>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-900">הצג סיכום שבועי</p>
          <p className="text-[11px] text-gray-500">כרטיס סיכום אימונים ותזונה בדשבורד</p>
        </div>
        <Toggle enabled={showWeeklySummary} onChange={setShowWeeklySummary} label="הצג סיכום שבועי" />
      </div>

      <div className="h-px bg-gray-100" />

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-900">אפשר התראות חכמות</p>
          <p className="text-[11px] text-gray-500">
            התראה אם התזונה נמוכה ביותר מ-20% ביומיים רצופים
          </p>
        </div>
        <Toggle enabled={smartAlertsEnabled} onChange={setSmartAlertsEnabled} label="התראות חכמות" />
      </div>
    </section>
  )
}
