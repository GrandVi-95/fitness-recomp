"use client"

import { useState } from "react"
import { Settings2 } from "lucide-react"
import { useGymStore, type SessionExercise } from "@/store/gymStore"
import { computeProgression } from "@/lib/training"
import { apiJson, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { cn } from "@/lib/utils"

const QUICK_STEPS = [1, 2, 2.5, 4.5, 5, 7, 10]

const SOURCE_HE = {
  manual: "הוגדר ידנית",
  learned: "נלמד מההיסטוריה",
  default: "ברירת מחדל",
} as const

/**
 * "Weight jump" line under the progression hint: shows which step the
 * suggestion used for this machine and lets the user correct it once.
 * The choice is saved per exercise and the suggestion is recomputed now.
 */
export default function LoadStepControl({ ex }: { ex: SessionExercise }) {
  const setExerciseLoadStep = useGymStore((s) => s.setExerciseLoadStep)
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [saving, setSaving] = useState(false)

  const p = ex.progression
  const weighted =
    ex.trackingType !== "duration" &&
    ex.trackingType !== "reps_only" &&
    ex.equipment !== "bodyweight" &&
    (ex.previousPerformance?.topSetWeightKg ?? 0) > 0
  if (!weighted || !p?.stepKg) return null

  const currentStep = ex.loadStepKg ?? p.stepKg
  const source = ex.loadStepKg ? "manual" : (p.stepSource ?? "default")

  async function save(stepKg: number | null) {
    if (saving) return
    setSaving(true)
    try {
      await apiJson(`/api/exercises/${ex.exerciseId}`, "PATCH", { loadStepKg: stepKg })
      if (stepKg == null) {
        // Back to automatic: the learned step needs the full history, which
        // only the server has — the next session picks it up.
        setExerciseLoadStep(ex.exerciseId, null)
        showToast({ title: "קפיצת משקל אוטומטית", subtitle: "תחושב מחדש מהאימון הבא" })
      } else {
        const prev = ex.previousPerformance
        const progression = prev
          ? computeProgression({
              targetReps: ex.targetReps,
              equipment: ex.equipment,
              trackingType: ex.trackingType ?? "weight_reps",
              targetSets: ex.targetSets,
              manualStepKg: stepKg,
              sets: prev.sets.map((s) => ({
                reps: s.reps,
                weightKg: s.weightKg,
                rpe: s.rpe ?? null,
                durationSecs: s.durationSecs ?? null,
              })),
            })
          : undefined
        setExerciseLoadStep(ex.exerciseId, stepKg, progression)
        showToast({ title: `קפיצת משקל: ${stepKg} ק"ג`, subtitle: "נשמר לתרגיל הזה" })
      }
      setOpen(false)
    } catch (e) {
      showToast({ title: "השמירה נכשלה", subtitle: errorMessage(e), variant: "error" })
    } finally {
      setSaving(false)
    }
  }

  function saveDraft() {
    const v = parseFloat(draft.replace(",", "."))
    if (Number.isFinite(v) && v >= 0.25 && v <= 50) save(Math.round(v * 100) / 100)
  }

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => {
          setDraft(String(currentStep))
          setOpen((o) => !o)
        }}
        className="inline-flex items-center gap-1 text-[11px] text-amber-700/80 font-medium"
        aria-expanded={open}
        aria-label={`קפיצת משקל ${currentStep} ק"ג, ${SOURCE_HE[source]}. לחץ לשינוי`}
      >
        <Settings2 size={12} aria-hidden />
        קפיצת משקל: {currentStep} ק&quot;ג · {SOURCE_HE[source]}
        <span className="underline">שנה</span>
      </button>

      {open && (
        <div className="mt-2 rounded-xl bg-white/80 p-2.5 text-start" dir="rtl">
          <p className="text-[11px] text-gray-500 mb-2">
            בכמה ק&quot;ג המכונה הזו עולה בכל פעם?
          </p>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {QUICK_STEPS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={saving}
                onClick={() => save(s)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs font-semibold border",
                  s === currentStep
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-white text-amber-800 border-amber-200",
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  e.stopPropagation()
                  saveDraft()
                }
              }}
              aria-label='קפיצת משקל בק"ג'
              className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-base text-center"
            />
            <button
              type="button"
              disabled={saving}
              onClick={saveDraft}
              className="px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              שמור
            </button>
            {ex.loadStepKg != null && (
              <button
                type="button"
                disabled={saving}
                onClick={() => save(null)}
                className="px-2 py-1 text-xs text-gray-500 underline disabled:opacity-50"
              >
                אוטומטי
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
