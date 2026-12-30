"use client"

import { useCallback, useEffect, useReducer, useState } from "react"
import { Settings, Save, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiFetch, apiJson, errorMessage } from "@/lib/apiFetch"
import {
  formReducer,
  buildSaveBody,
  type SettingsData,
  type SetField,
} from "@/components/settings/settingsForm"
import ProfileSection from "@/components/settings/ProfileSection"
import BodySection from "@/components/settings/BodySection"
import ModesSection from "@/components/settings/ModesSection"
import TargetsSection from "@/components/settings/TargetsSection"
import AiSection from "@/components/settings/AiSection"
import DisplaySection from "@/components/settings/DisplaySection"
import ReportSection from "@/components/settings/ReportSection"
import SecuritySection from "@/components/settings/SecuritySection"
import DangerZoneSection from "@/components/settings/DangerZoneSection"

type LoadState = "loading" | "error" | "ready"

export default function SettingsPage() {
  const [data, setData]           = useState<SettingsData | null>(null)
  const [loadState, setLoadState] = useState<LoadState>("loading")
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving]       = useState(false)
  const [saved, setSaved]         = useState(false)
  const [error, setError]         = useState<string | null>(null)

  // One form state, initialised from the server data. `null` until the load
  // succeeded — so a failed load can never let Save overwrite the real
  // profile with hardcoded defaults.
  const [form, dispatch] = useReducer(formReducer, null)
  const set: SetField = useCallback((field, value) => {
    dispatch({ type: "set", field, value } as Parameters<typeof dispatch>[0])
  }, [])

  // ── Load from server ────────────────────────────────────────────────────────

  const fetchSettings = useCallback(async () => {
    try {
      const d = await apiFetch<SettingsData>("/api/settings")
      if (!d) throw new Error("שגיאה בטעינת ההגדרות")
      setData(d)
      dispatch({ type: "load", data: d })
      setLoadState("ready")
    } catch (e) {
      setLoadError(errorMessage(e))
      setLoadState("error")
    }
  }, [])

  useEffect(() => {
    void fetchSettings()
  }, [fetchSettings])

  const handleRetry = () => {
    setLoadState("loading")
    setLoadError(null)
    void fetchSettings()
  }

  // ── Save ────────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!form || loadState !== "ready") return
    setSaving(true)
    setError(null)
    try {
      await apiJson("/api/settings", "PUT", buildSaveBody(form))
      setSaved(true)
      dispatch({ type: "saved" })
      setTimeout(() => setSaved(false), 3000)
    } catch (e) {
      setError(errorMessage(e) || "שמירה נכשלה — אנא נסה שוב.")
    } finally {
      setSaving(false)
    }
  }

  // ── Loading / error states ──────────────────────────────────────────────────

  if (loadState === "loading") {
    return (
      <div className="flex items-center justify-center min-h-64 text-gray-400">
        טוען הגדרות…
      </div>
    )
  }

  if (loadState === "error" || !form || !data) {
    return (
      <div className="bg-[#F9FAFB] px-4 py-10 max-w-lg mx-auto flex flex-col items-center gap-4 text-center" role="alert">
        <AlertCircle size={28} className="text-[#FF3B30]" />
        <div>
          <p className="text-base font-semibold text-gray-900">לא ניתן לטעון את ההגדרות</p>
          <p className="text-sm text-gray-500 mt-1">{loadError ?? "שגיאה — נסה שוב"}</p>
          <p className="text-xs text-gray-400 mt-1">השמירה מושבתת עד שההגדרות ייטענו, כדי לא לדרוס את הפרופיל.</p>
        </div>
        <button
          onClick={handleRetry}
          className="flex items-center gap-2 rounded-full bg-[#007AFF] px-5 py-2.5 text-sm font-bold text-white active:scale-95 transition"
        >
          <RotateCcw size={15} /> נסה שוב
        </button>
      </div>
    )
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="bg-[#F9FAFB] px-4 py-5 space-y-5 max-w-lg mx-auto">

      {/* ── כותרת ─────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-blue-50 text-[#007AFF]">
          <Settings size={20} strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">הגדרות</h1>
          <p className="text-xs text-gray-500">פרופיל · גוף · תזונה · AI</p>
        </div>
      </div>

      <ProfileSection form={form} set={set} />
      <BodySection form={form} set={set} data={data} />
      <ModesSection form={form} set={set} data={data} />
      <TargetsSection form={form} set={set} data={data} />
      <AiSection form={form} set={set} data={data} />
      <DisplaySection form={form} set={set} />
      <ReportSection form={form} set={set} />
      <SecuritySection />

      {/* ── Error ─────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-2 text-[#FF3B30] bg-red-50 rounded-2xl px-4 py-3 text-sm" role="alert">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* ── Success toast ──────────────────────────────────── */}
      {saved && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-100 text-[#34C759] rounded-2xl px-4 py-3 text-sm">
          <CheckCircle2 size={16} /> ההגדרות נשמרו בהצלחה ✓
        </div>
      )}

      {/* ── שמור ──────────────────────────────────────────── */}
      <button
        onClick={handleSave}
        disabled={saving || loadState !== "ready"}
        className={cn(
          "w-full flex items-center justify-center gap-2 rounded-full py-4 text-base font-bold text-white active:scale-95 transition",
          saved
            ? "bg-[#34C759]"
            : "bg-[#007AFF] disabled:opacity-50",
        )}
      >
        {saving ? (
          <><span className="animate-spin">◌</span> שומר…</>
        ) : saved ? (
          <><CheckCircle2 size={20} /> נשמר בהצלחה!</>
        ) : (
          <><Save size={20} /> שמור הגדרות</>
        )}
      </button>

      <DangerZoneSection />
    </div>
  )
}
