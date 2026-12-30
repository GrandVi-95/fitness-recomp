"use client"

import { useState } from "react"
import { ShieldAlert, CheckCircle2, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiFetch, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { CARD } from "./settingsForm"

export default function DangerZoneSection() {
  const { showToast } = useToast()
  const [showResetModal, setShowResetModal]     = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState("")
  const [resetting, setResetting]               = useState(false)
  const [resetDone, setResetDone]               = useState(false)

  const handleReset = async () => {
    if (resetConfirmText !== "איפוס") return
    setResetting(true)
    try {
      await apiFetch("/api/settings/reset", { method: "POST" })
      setResetDone(true)
      setShowResetModal(false)
      setResetConfirmText("")
    } catch (e) {
      showToast({ title: "שגיאה באיפוס — אנא נסה שוב", subtitle: errorMessage(e), variant: "error" })
    } finally {
      setResetting(false)
    }
  }

  return (
    <>
      <section className={cn(CARD, "border border-red-100 p-4 space-y-3")}>
        <h2 className="text-sm font-semibold flex items-center gap-2 text-[#FF3B30]">
          <ShieldAlert size={15} /> אזור מסוכן
        </h2>
        <p className="text-xs text-gray-500 leading-relaxed">
          <span className="text-[#FF3B30]/80">נמחק:</span> סשנים, סטים, יומני תזונה, מדדי גוף ותמונות.{" "}
          <span className="text-[#34C759]/80">נשמר:</span> תוכניות אימון, ספריית תרגילים, מסד מזון והגדרות AI.
        </p>
        {resetDone && (
          <p className="text-xs text-[#34C759] flex items-center gap-1.5">
            <CheckCircle2 size={13} /> הנתונים אופסו בהצלחה.
          </p>
        )}
        <button
          onClick={() => { setShowResetModal(true); setResetConfirmText("") }}
          className="flex items-center gap-2 bg-red-50 hover:bg-red-100 text-[#FF3B30] rounded-full px-4 py-2.5 text-sm font-semibold active:scale-95 transition"
        >
          <Trash2 size={15} /> איפוס נתוני מערכת
        </button>
      </section>

      {/* ── מודל איפוס ────────────────────────────────────── */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-6"
          onClick={() => setShowResetModal(false)}
        >
          <div
            className={cn(CARD, "border border-red-100 p-6 w-full max-w-sm space-y-4")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#FF3B30]">
              <ShieldAlert size={20} />
              <h3 className="text-base font-bold">אישור איפוס</h3>
            </div>
            <p className="text-sm text-gray-900 leading-relaxed">
              פעולה זו תמחק לצמיתות את כל נתוני האימון, התזונה, ומדדי הגוף שלך.
            </p>
            <div className="space-y-2">
              <label className="text-xs text-gray-400">
                הקלד <span className="font-bold text-[#FF3B30]">איפוס</span> לאישור:
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="הקלד 'איפוס' לאישור..."
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[#FF3B30]"
                autoFocus
                dir="rtl"
              />
            </div>
            <button
              onClick={handleReset}
              disabled={resetConfirmText !== "איפוס" || resetting}
              className="w-full flex items-center justify-center gap-2 bg-[#FF3B30] disabled:opacity-40 rounded-full py-3 text-sm font-bold text-white active:scale-95 transition"
            >
              {resetting ? (
                <><span className="animate-spin">◌</span> מאפס…</>
              ) : (
                <><Trash2 size={14} /> אפס נתונים</>
              )}
            </button>
            <button
              onClick={() => setShowResetModal(false)}
              className="w-full bg-gray-100 hover:bg-gray-200 rounded-full py-2.5 text-sm font-semibold text-gray-500 active:scale-95 transition"
            >
              ביטול
            </button>
          </div>
        </div>
      )}
    </>
  )
}
