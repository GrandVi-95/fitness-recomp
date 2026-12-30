"use client"

import { Palmtree, FlaskConical } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiJson, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { CARD, type SettingsData } from "./settingsForm"
import { Toggle } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function ModesSection({ form, set, data }: { form: SettingsForm; set: SetField; data: SettingsData }) {
  const { showToast } = useToast()
  const { vacationMode, creatineCalibration } = form

  // These modes toggle immediately (not batched into the main save button) —
  // they're mode switches, not form fields. Optimistic; reverted on failure.
  const handleToggleVacation = async (value: boolean) => {
    set("vacationMode", value)
    try {
      await apiJson("/api/settings", "PUT", { vacationMode: value })
    } catch (e) {
      set("vacationMode", !value)
      showToast({ title: "עדכון מצב חופשה נכשל", subtitle: errorMessage(e), variant: "error" })
    }
  }

  const handleToggleCreatine = async (value: boolean) => {
    set("creatineCalibration", value)
    try {
      await apiJson("/api/settings", "PUT", { creatineCalibrationActive: value })
    } catch (e) {
      set("creatineCalibration", !value)
      showToast({ title: "עדכון כיול קריאטין נכשל", subtitle: errorMessage(e), variant: "error" })
    }
  }

  return (
    <>
    <section
      className={cn(
        CARD,
        "p-4 space-y-1 border transition-colors",
        vacationMode
          ? "bg-gradient-to-br from-orange-50 to-blue-50 border-[#FF9500]/30"
          : "border-transparent",
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Palmtree size={17} className={vacationMode ? "text-[#FF9500]" : "text-gray-400"} />
          <div>
            <p className="text-sm font-semibold text-gray-900">מצב חופשה</p>
            <p className="text-[11px] text-gray-500">
              משהה את הצ&apos;ק-אין הדו-שבועי, לא מבקש מדידות משקל/מותן, ומקפיא
              את תיקון הקלוריות במקומו — מעקב ה-AI גם הופך לגס ורגוע יותר.
            </p>
          </div>
        </div>
        <Toggle enabled={vacationMode} onChange={handleToggleVacation} label="מצב חופשה" />
      </div>
    </section>

    {/* ── כיול קריאטין — מנוע ה-Check-In ממשיך, אך ללא קיצוצים ── */}
    <section
      className={cn(
        CARD,
        "p-4 space-y-1 border transition-colors",
        creatineCalibration
          ? "bg-gradient-to-br from-violet-50 to-blue-50 border-violet-300/40"
          : "border-transparent",
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical size={17} className={creatineCalibration ? "text-violet-500" : "text-gray-400"} />
          <div>
            <p className="text-sm font-semibold text-gray-900">כיול קריאטין</p>
            <p className="text-[11px] text-gray-500">
              משעה את קיצוץ הקלוריות באלגוריתם ה-Check-In כדי למנוע ירידה שגויה ביעדים
              עקב צבירת נוזלים תוך-שריריים מקריאטין (3–5 גר&apos; ביום; טעינה אינה חובה).
              נכבה אוטומטית אחרי {data.creatineCalibrationDays ?? 28} ימים.
            </p>
            {creatineCalibration && data.creatineStartedAt && (
              <p className="text-[11px] text-violet-600 mt-0.5">
                פעיל מאז {new Date(data.creatineStartedAt).toLocaleDateString("he-IL")}
              </p>
            )}
          </div>
        </div>
        <Toggle enabled={creatineCalibration} onChange={handleToggleCreatine} label="כיול קריאטין" />
      </div>
    </section>
    </>
  )
}
