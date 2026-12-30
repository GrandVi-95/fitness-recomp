"use client"

import { useState, useEffect, useRef } from "react"
import { Loader2, Check, X, ScanLine, Upload, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { resizeImage, splitDataUrl } from "@/lib/image"
import { posNum, scaleSub, type LabelScan, type MealType } from "./types"

// ─────────────────────────────────────────────────────────────
// סריקת תווית תזונה — scan a nutrition label, pick a portion, log it (and
// optionally save the product as a zero-prep recipe / protein powder).
//
// Split into a state hook (useLabelScanFlow) plus two views, because the
// trigger button lives in the log card's tool row while the review card
// renders further down: <LabelScanButton> and <LabelScanPanel>.
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// הגדרת "יחידה" לתווית סרוקה — לפי מספר יחידות באריזה, או לפי שקילה ישירה
// של יחידה אחת על מאזני מטבח (למשל פרוסת גבינה ~28 גרם).
//
// Local draft state stays fully inside this component and only reaches the
// parent's labelScan on explicit confirm (button click or Enter) — never on
// every keystroke, which previously caused the input to vanish mid-typing
// (typing "1" of "15" already satisfied the parent's "has a unit weight"
// condition and unmounted this block instantly).
// ─────────────────────────────────────────────────────────────

function UnitDefinitionInput({
  hasPackageWeight,
  onConfirmCount,
  onConfirmWeight,
}: {
  hasPackageWeight: boolean
  onConfirmCount: (units: string) => void
  onConfirmWeight: (grams: string) => void
}) {
  const [mode, setMode] = useState<"count" | "weight">(hasPackageWeight ? "count" : "weight")
  const [draft, setDraft] = useState("")

  const confirm = () => {
    if (!posNum(draft)) return
    if (mode === "count") onConfirmCount(draft)
    else onConfirmWeight(draft)
    setDraft("")
  }

  return (
    <div className="space-y-2 bg-white border border-cyan-100 rounded-lg px-3 py-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => { setMode("count"); setDraft("") }}
          className={cn(
            "px-2 py-1 rounded-md text-[10px] font-semibold transition-colors",
            mode === "count" ? "bg-cyan-600 text-white" : "bg-gray-100 text-gray-500",
          )}
        >
          לפי מספר יחידות באריזה
        </button>
        <button
          type="button"
          onClick={() => { setMode("weight"); setDraft("") }}
          className={cn(
            "px-2 py-1 rounded-md text-[10px] font-semibold transition-colors",
            mode === "weight" ? "bg-cyan-600 text-white" : "bg-gray-100 text-gray-500",
          )}
        >
          לפי שקילה של יחידה אחת (גרם)
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-[#FF9500] shrink-0">
          {mode === "count"
            ? "כמה יחידות יש באריזה כולה?"
            : "מה משקל יחידה אחת? — שקול על מאזני מטבח"}
        </span>
        <input
          type="number"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); confirm() }
          }}
          placeholder={mode === "count" ? "4" : "28"}
          className="w-16 bg-gray-50 rounded-lg px-2 py-1 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none border border-gray-200 focus:border-cyan-400 text-center transition-colors"
        />
        <button
          type="button"
          onClick={confirm}
          disabled={!posNum(draft)}
          className="flex items-center gap-1 bg-cyan-600 hover:bg-cyan-600/90 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white transition-colors"
        >
          <Check size={11} /> אישור
        </button>
      </div>
      {mode === "count" && !hasPackageWeight && (
        <p className="text-[10px] text-gray-400">(נדרש גם משקל אריזה כדי לחשב לפי מספר יחידות)</p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// LabelScannerModal — an intermediary surface between clicking "סרוק תווית"
// and actually picking a file. Clicking the native file input directly steals
// browser focus to the OS picker, leaving nowhere for the user to Ctrl+V a
// screenshot onto — this modal is that missing UI surface: a dropzone the
// user can click (opens the file picker), drag an image onto, or paste into.
// ─────────────────────────────────────────────────────────────

function LabelScannerModal({
  onClose,
  onDropzoneClick,
  onDropFile,
}: {
  onClose: () => void
  onDropzoneClick: () => void
  onDropFile: (e: React.DragEvent) => void
}) {
  const [dragOver, setDragOver] = useState(false)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white border border-gray-100 rounded-2xl p-4 space-y-3 shadow-[0_8px_30px_rgb(0,0,0,0.08)]"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-[#007AFF] flex items-center gap-1.5">
            <ScanLine size={14} /> סריקת תווית תזונה
          </p>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="סגור"
          >
            <X size={15} />
          </button>
        </div>

        {/* Whole area is tappable (a massive touch target on mobile) — a
            plain <div> rather than a <button> so the explicit CTA button
            below can be nested inside it without invalid button-in-button
            markup. */}
        <div
          role="button"
          tabIndex={0}
          onClick={onDropzoneClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onDropzoneClick() }
          }}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { setDragOver(false); onDropFile(e) }}
          className={cn(
            "w-full flex flex-col items-center gap-3 rounded-xl border-2 border-dashed py-8 px-4 transition-colors cursor-pointer",
            dragOver
              ? "border-[#007AFF] bg-blue-50"
              : "border-gray-200 hover:border-[#007AFF]/50 hover:bg-gray-50",
          )}
        >
          <Upload size={26} className={dragOver ? "text-[#007AFF]" : "text-gray-300"} />
          <p className="text-xs text-gray-500 text-center leading-relaxed">
            לחץ לבחירת תמונה, או פשוט הדבק (Ctrl+V) / גרור לכאן
          </p>

          {/* Explicit, prominent CTA — mobile has no Ctrl+V / drag-and-drop,
              so this is the primary action there (opens the native
              camera-or-gallery chooser via the underlying file input). */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDropzoneClick() }}
            className="w-full flex items-center justify-center gap-2 bg-[#007AFF] hover:bg-[#007AFF]/90 active:scale-95 rounded-full py-3.5 text-sm font-bold text-white transition shadow-lg shadow-blue-500/20"
          >
            📸 צלם או בחר תמונה מגלריה
          </button>
        </div>
      </div>
    </div>
  )
}

export function useLabelScanFlow({
  selectedMeal,
  fetchToday,
}: {
  selectedMeal: MealType
  fetchToday: () => Promise<void>
}) {
  const labelInputRef = useRef<HTMLInputElement>(null)
  const [labelModalOpen,   setLabelModalOpen]   = useState(false)
  const [labelLoading,     setLabelLoading]     = useState(false)
  const [labelScan,        setLabelScan]        = useState<LabelScan | null>(null)
  const [labelError,       setLabelError]       = useState<string | null>(null)
  const [labelPortionMode, setLabelPortionMode] = useState<"units" | "grams" | "percent">("grams")
  const [labelPortion,     setLabelPortion]     = useState("50")
  const [labelSaveProduct, setLabelSaveProduct] = useState(true)
  const [labelLogging,     setLabelLogging]     = useState(false)
  const [powderSaving,     setPowderSaving]     = useState(false)
  const [powderSaved,      setPowderSaved]      = useState(false)
  // Id of the recipe already created for the current scan — a retry after a
  // failed log reuses it instead of POSTing a duplicate product.
  const [labelSavedRecipeId, setLabelSavedRecipeId] = useState<string | null>(null)


  // ── סריקת תווית תזונה ────────────────────────────────────────
  // Core label-scan logic, shared by the file-picker input and clipboard paste.
  const processLabelImageFile = async (file: File) => {
    setLabelLoading(true)
    setLabelScan(null)
    setLabelSavedRecipeId(null)
    setLabelError(null)
    try {
      // Downscale first (a bit larger than meal photos so small label text
      // stays legible) — raw camera photos blow past the request-body limit.
      const { base64, mimeType } = splitDataUrl(await resizeImage(file, 1600, 0.85))
      const res = await fetch("/api/ai/scan-label", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ image: base64, mimeType }),
      })
      const data = await res.json()
      if (!res.ok) {
        setLabelError(data.error ?? "שגיאה בסריקת התווית")
        return
      }
      setLabelScan({
        productName:     data.productName ?? "",
        packageWeightG:  data.packageWeightG  ? String(data.packageWeightG)  : "",
        unitWeightG:     data.unitWeightG     ? String(data.unitWeightG)     : "",
        unitsPerPackage: data.unitsPerPackage ? String(data.unitsPerPackage) : "",
        per100g:         data.per100g,
        confidence:      data.confidence,
      })
      // Pre-packaged items are eaten by the piece — default to unit mode when
      // the label gave us (or lets us derive) a unit weight.
      const hasUnit = !!data.unitWeightG || (!!data.packageWeightG && !!data.unitsPerPackage)
      setLabelPortionMode(hasUnit ? "units" : "grams")
      setLabelPortion(hasUnit ? "1" : "50")
    } catch {
      setLabelError("שגיאה בסריקת התווית — נסה שוב")
    } finally {
      setLabelLoading(false)
    }
  }

  const handleLabelScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLabelModalOpen(false)
    await processLabelImageFile(file)
    if (labelInputRef.current) labelInputRef.current.value = ""
  }

  // Drag-and-drop straight onto the modal's dropzone.
  const handleLabelDropFile = async (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (!file) return
    setLabelModalOpen(false)
    await processLabelImageFile(file)
  }

  // Clipboard paste (Ctrl+V / Cmd+V) — lets the user paste a screenshot of a
  // nutrition label directly instead of picking a file. Only wired up while
  // the scanner modal is open (see the effect below), so it never interferes
  // with pasting elsewhere on the page (e.g. the product-name field).
  const handleLabelPasteImage = async (e: ClipboardEvent) => {
    if (labelLoading) return
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile()
        if (file) {
          e.preventDefault()
          setLabelModalOpen(false)
          await processLabelImageFile(file)
        }
        return
      }
    }
  }

  useEffect(() => {
    if (!labelModalOpen) return
    window.addEventListener("paste", handleLabelPasteImage)
    return () => window.removeEventListener("paste", handleLabelPasteImage)
  }, [labelModalOpen, labelLoading]) // eslint-disable-line react-hooks/exhaustive-deps

  // Weight of one unit: from the label's per-unit column, or derived as
  // packageWeight / unitsPerPackage when the user tells us the piece count.
  const labelUnitWeightG = (): number | null => {
    if (!labelScan) return null
    const direct = posNum(labelScan.unitWeightG)
    if (direct) return direct
    const pkg   = posNum(labelScan.packageWeightG)
    const units = posNum(labelScan.unitsPerPackage)
    return pkg && units ? pkg / units : null
  }

  // Whole-package weight: printed on the label, or unitWeight × unitsPerPackage
  const labelPackageGrams = (): number | null => {
    if (!labelScan) return null
    const pkg = posNum(labelScan.packageWeightG)
    if (pkg) return pkg
    const unit  = posNum(labelScan.unitWeightG)
    const units = posNum(labelScan.unitsPerPackage)
    return unit && units ? unit * units : null
  }

  // Resolve the portion input to grams for the selected mode
  const labelPortionGrams = (): number | null => {
    if (!labelScan) return null
    const val = parseFloat(labelPortion)
    if (!Number.isFinite(val) || val <= 0) return null
    if (labelPortionMode === "grams") return val
    if (labelPortionMode === "units") {
      const unit = labelUnitWeightG()
      return unit ? unit * val : null
    }
    const pkg = labelPackageGrams()
    return pkg ? (pkg * val) / 100 : null
  }

  const handleLogLabelPortion = async () => {
    if (!labelScan || labelLogging) return
    const grams = labelPortionGrams()
    if (!grams) return
    const name = labelScan.productName.trim() || "מוצר סרוק"
    setLabelLogging(true)
    setLabelError(null)
    const factor = grams / 100
    try {
      // Save as a zero-prep recipe (shared store with Saved Recipes) so the
      // product shows up in the recipes menu for one-tap future portions.
      // Requires whole-package totals — hence the labelPackageGrams() guard.
      const pkgGrams = labelPackageGrams()
      if (labelSaveProduct && pkgGrams && !labelSavedRecipeId) {
        const pf = pkgGrams / 100
        const unitW = labelUnitWeightG()
        const unitPct = unitW ? Math.round((unitW / pkgGrams) * 1000) / 10 : null
        const recipeRes = await fetch("/api/recipes", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({
            name,
            ingredients:   `מוצר סרוק מתווית · אריזה ${Math.round(pkgGrams)} גרם · ל-100 גרם: ${labelScan.per100g.calories} קק"ל, ${labelScan.per100g.protein}ג' חלבון`,
            totalCalories: Math.round(labelScan.per100g.calories * pf),
            totalProtein:  Math.round(labelScan.per100g.protein  * pf * 10) / 10,
            totalCarbs:    Math.round(labelScan.per100g.carbs    * pf),
            totalFat:      Math.round(labelScan.per100g.fat      * pf * 10) / 10,
            // Unknown sugar is omitted (recipes can't store "unknown" yet)
            ...(labelScan.per100g.sugar !== null && {
              totalSugar: Math.round(labelScan.per100g.sugar * pf * 10) / 10,
            }),
            // One unit as the default serving when known, else the standard 25%
            // (0 < pct ≤ 100 — a unit heavier than the package falls back to 100%)
            defaultServingPct: unitPct && unitPct > 0 ? Math.min(100, unitPct) : 25,
          }),
        }).catch(() => null)
        if (!recipeRes?.ok) setLabelError("הארוחה תירשם, אך שמירת המוצר למתכונים נכשלה")
        else {
          const saved = (await recipeRes.json().catch(() => null)) as { recipe?: { id?: string } } | null
          setLabelSavedRecipeId(saved?.recipe?.id ?? "saved")
        }
      }
      const res = await fetch("/api/nutrition/log", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          mealType:    selectedMeal,
          directItems: [{
            name,
            quantity: Math.round(grams),
            unit:     "g",
            calories: Math.round(labelScan.per100g.calories * factor * 10) / 10,
            protein:  Math.round(labelScan.per100g.protein  * factor * 10) / 10,
            carbs:    Math.round(labelScan.per100g.carbs    * factor * 10) / 10,
            fat:      Math.round(labelScan.per100g.fat      * factor * 10) / 10,
            // Sub-nutrients from the label; null when the label didn't print them
            sugar:        scaleSub(labelScan.per100g.sugar,        factor),
            fiber:        scaleSub(labelScan.per100g.fiber,        factor),
            saturatedFat: scaleSub(labelScan.per100g.saturatedFat, factor),
          }],
        }),
      })
      if (!res.ok) {
        setLabelError("הרישום נכשל — נסה שוב")
        return
      }
      setLabelScan(null)
      setLabelSavedRecipeId(null)
      await fetchToday()
    } catch {
      setLabelError("שגיאת חיבור — נסה שוב")
    } finally {
      setLabelLogging(false)
    }
  }

  // A scanned label reads as a protein powder either by name (common brand/
  // category words) or by density — whole foods essentially never reach 40g
  // protein per 100g, so a high reading is a strong tell even with no name.
  const isLikelyProteinPowder = (scan: LabelScan): boolean => {
    const name = scan.productName.toLowerCase()
    const keywords = ["חלבון", "protein", "whey", "איזופרו", "iso", "מבודד", "gainer", "מסה"]
    if (keywords.some((k) => name.includes(k))) return true
    return scan.per100g.protein >= 40
  }

  // Saves the CURRENTLY SELECTED portion (whatever the user set via the
  // units/grams/% picker above — e.g. "1 unit = 30g") as this powder's
  // per-scoop macros, so the Shake Builder can reuse it later.
  const handleSaveToPowders = async () => {
    if (!labelScan || powderSaving) return
    const grams = labelPortionGrams()
    if (!grams) return
    setPowderSaving(true)
    const factor = grams / 100
    try {
      const res = await fetch("/api/proteins", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          name:             labelScan.productName.trim() || "אבקת חלבון",
          caloriesPerScoop: Math.round(labelScan.per100g.calories * factor * 10) / 10,
          proteinPerScoop:  Math.round(labelScan.per100g.protein  * factor * 10) / 10,
          carbsPerScoop:    Math.round(labelScan.per100g.carbs    * factor * 10) / 10,
          fatPerScoop:      Math.round(labelScan.per100g.fat      * factor * 10) / 10,
          sugarPerScoop:    labelScan.per100g.sugar == null
            ? null
            : Math.round(labelScan.per100g.sugar * factor * 10) / 10,
        }),
      })
      if (res.ok) {
        setPowderSaved(true)
        setTimeout(() => setPowderSaved(false), 2500)
      }
    } catch {
      // Silent — this is a secondary convenience action, not the primary log flow.
    } finally {
      setPowderSaving(false)
    }
  }

  return {
    labelInputRef,
    labelModalOpen,
    setLabelModalOpen,
    labelLoading,
    labelScan,
    setLabelScan,
    labelError,
    labelPortionMode,
    setLabelPortionMode,
    labelPortion,
    setLabelPortion,
    labelSaveProduct,
    setLabelSaveProduct,
    labelLogging,
    powderSaving,
    powderSaved,
    setLabelSavedRecipeId,
    handleLabelScan,
    handleLabelDropFile,
    labelUnitWeightG,
    labelPackageGrams,
    labelPortionGrams,
    handleLogLabelPortion,
    isLikelyProteinPowder,
    handleSaveToPowders,
  }
}

export type LabelScanFlowState = ReturnType<typeof useLabelScanFlow>

// Label-scan button — opens the intermediary dropzone modal rather than the
// native file picker directly, so there's a UI surface to Ctrl+V a
// screenshot onto before a file is chosen.
export function LabelScanButton({ flow, busy }: { flow: LabelScanFlowState; busy: boolean }) {
  const { labelLoading, setLabelModalOpen } = flow
  return (
    <button
      onClick={() => setLabelModalOpen(true)}
      disabled={labelLoading || busy}
      className="flex-1 flex items-center justify-center gap-2 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200 hover:border-cyan-300 rounded-xl py-2 text-xs font-medium text-gray-500 hover:text-cyan-600 transition-colors"
    >
      {labelLoading ? (
        <>
          <Loader2 size={13} className="animate-spin text-cyan-500" />
          <span className="text-cyan-600">סורק...</span>
        </>
      ) : (
        <>
          <ScanLine size={13} className="text-cyan-500" />
          סרוק תווית
        </>
      )}
    </button>
  )
}

// Hidden file input + dropzone modal + the scanned-product portion card.
export function LabelScanPanel({ flow }: { flow: LabelScanFlowState }) {
  const {
    labelInputRef,
    labelModalOpen,
    setLabelModalOpen,
    labelScan,
    setLabelScan,
    labelError,
    labelPortionMode,
    setLabelPortionMode,
    labelPortion,
    setLabelPortion,
    labelSaveProduct,
    setLabelSaveProduct,
    labelLogging,
    powderSaving,
    powderSaved,
    setLabelSavedRecipeId,
    handleLabelScan,
    handleLabelDropFile,
    labelUnitWeightG,
    labelPackageGrams,
    labelPortionGrams,
    handleLogLabelPortion,
    isLikelyProteinPowder,
    handleSaveToPowders,
  } = flow
  return (
    <>
      <input
        ref={labelInputRef}
        type="file"
        accept="image/*"
        // No `capture` attribute here (unlike the meal-photo input) — that
        // attribute forces the camera open directly on mobile, skipping
        // the native "Camera or Photo Library" chooser we want to offer.
        className="hidden"
        onChange={handleLabelScan}
      />

      {labelModalOpen && (
        <LabelScannerModal
          onClose={() => setLabelModalOpen(false)}
          onDropzoneClick={() => labelInputRef.current?.click()}
          onDropFile={handleLabelDropFile}
        />
      )}

      {/* ── כרטיס מנה ממוצר סרוק ─────────────────────────── */}
      {labelScan && (
        <div className="bg-cyan-50 border border-cyan-100 rounded-xl p-3 space-y-2.5" dir="rtl">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-cyan-600 font-semibold flex items-center gap-1.5">
              <ScanLine size={12} /> תווית נסרקה
              {labelScan.confidence !== "high" && (
                <span className="text-[#FF9500] font-normal">· ודא ערכים — סריקה חלקית</span>
              )}
            </p>
            <button
              onClick={() => { setLabelScan(null); setLabelSavedRecipeId(null) }}
              className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="סגור"
            >
              <X size={13} />
            </button>
          </div>

          <input
            type="text"
            value={labelScan.productName}
            onChange={e => setLabelScan({ ...labelScan, productName: e.target.value })}
            placeholder="שם המוצר"
            className="w-full bg-white rounded-lg px-3 py-2 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none border border-gray-200 focus:border-cyan-400 transition-colors"
          />

          <p className="text-[10px] text-gray-500">
            ל-100 גרם: {labelScan.per100g.calories} קק&quot;ל · {labelScan.per100g.protein}ג&apos; חלבון · {labelScan.per100g.carbs}ג&apos; פחמ&apos; · {labelScan.per100g.fat}ג&apos; שומן{labelScan.per100g.sugar !== null && ` · ${labelScan.per100g.sugar}ג' סוכר`}
          </p>

          <div className="flex items-center gap-2">
            <label className="text-[11px] text-gray-500 shrink-0">משקל אריזה (אופציונלי)</label>
            <input
              type="number"
              value={labelScan.packageWeightG}
              onChange={e => setLabelScan({ ...labelScan, packageWeightG: e.target.value })}
              placeholder="גרם"
              className="w-20 bg-white rounded-lg px-2 py-1.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none border border-gray-200 focus:border-cyan-400 text-center transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              <button
                onClick={() => { setLabelPortionMode("units"); setLabelPortion("1") }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all",
                  labelPortionMode === "units" ? "bg-cyan-600 text-white" : "text-gray-500",
                )}
              >
                יחידות
              </button>
              <button
                onClick={() => { setLabelPortionMode("grams"); setLabelPortion("50") }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all",
                  labelPortionMode === "grams" ? "bg-cyan-600 text-white" : "text-gray-500",
                )}
              >
                גרם
              </button>
              <button
                onClick={() => { setLabelPortionMode("percent"); setLabelPortion("25") }}
                disabled={!labelPackageGrams()}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all disabled:opacity-30",
                  labelPortionMode === "percent" ? "bg-cyan-600 text-white" : "text-gray-500",
                )}
              >
                % מהאריזה
              </button>
            </div>
            <input
              type="number"
              value={labelPortion}
              onChange={e => setLabelPortion(e.target.value)}
              className="w-16 bg-white rounded-lg px-2 py-1.5 text-base text-gray-900 focus:outline-none border border-gray-200 focus:border-cyan-400 text-center transition-colors"
            />
            <span className="text-[11px] text-gray-500">
              {labelPortionMode === "units" ? "יח'" : labelPortionMode === "grams" ? "גרם" : "%"}
            </span>
          </div>

          {/* Unit weight unknown → let the user define it either by piece
              count (needs package weight too) or by weighing one unit
              directly on a kitchen scale (needs nothing else). */}
          {labelPortionMode === "units" && !labelUnitWeightG() && (
            <UnitDefinitionInput
              hasPackageWeight={!!posNum(labelScan.packageWeightG)}
              onConfirmCount={(units) =>
                setLabelScan((prev) => (prev ? { ...prev, unitsPerPackage: units } : prev))
              }
              onConfirmWeight={(grams) =>
                setLabelScan((prev) => (prev ? { ...prev, unitWeightG: grams } : prev))
              }
            />
          )}

          {(() => {
            const grams = labelPortionGrams()
            if (!grams) return (
              <p className="text-[10px] text-[#FF9500]/80">
                {labelPortionMode === "units"
                  ? "הזן משקל אריזה ומספר יחידות כדי לחשב משקל יחידה"
                  : labelPortionMode === "percent" && !labelPackageGrams()
                  ? "הזן משקל אריזה כדי להשתמש באחוזים"
                  : "הזן כמות תקינה"}
              </p>
            )
            const f = grams / 100
            const prefix = labelPortionMode === "units"
              ? `${labelPortion} יח' (${Math.round(grams)} גרם)`
              : `${Math.round(grams)} גרם`
            return (
              <p className="text-[11px] font-semibold text-gray-700">
                {prefix} = <span className="text-orange-500">{Math.round(labelScan.per100g.calories * f)} קק&quot;ל</span> · <span className="text-[#007AFF]">{Math.round(labelScan.per100g.protein * f * 10) / 10}ג&apos; חלב&apos;</span> · <span className="text-emerald-600">{Math.round(labelScan.per100g.carbs * f * 10) / 10}ג&apos; פחמ&apos;</span> · <span className="text-amber-600">{Math.round(labelScan.per100g.fat * f * 10) / 10}ג&apos; שומן</span>
              </p>
            )
          })()}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLabelSaveProduct(v => !v)}
              disabled={!labelPackageGrams()}
              className={cn(
                "flex items-center gap-1.5 text-[11px] transition-colors disabled:opacity-40",
                labelSaveProduct && labelPackageGrams() ? "text-cyan-600" : "text-gray-400",
              )}
            >
              <span className={cn(
                "w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors",
                labelSaveProduct && labelPackageGrams() ? "bg-cyan-600 border-cyan-500" : "border-gray-300",
              )}>
                {labelSaveProduct && !!labelPackageGrams() && <Check size={10} className="text-white" />}
              </span>
              שמור למתכונים שלי
            </button>
            {!labelPackageGrams() && (
              <span className="text-[10px] text-gray-400">(נדרש משקל אריזה לשמירה)</span>
            )}
          </div>

          {isLikelyProteinPowder(labelScan) && (
            <button
              onClick={handleSaveToPowders}
              disabled={powderSaving || !labelPortionGrams()}
              className={cn(
                "w-full flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-semibold transition-colors disabled:opacity-40",
                powderSaved ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-600 hover:bg-violet-100",
              )}
            >
              {powderSaving ? (
                <Loader2 size={12} className="animate-spin" />
              ) : powderSaved ? (
                <Check size={12} />
              ) : (
                <span>💪</span>
              )}
              {powderSaved ? "נשמר לאבקות שלי!" : "שמור לאבקות שלי"}
            </button>
          )}

          <button
            onClick={handleLogLabelPortion}
            disabled={labelLogging || !labelPortionGrams()}
            className="w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-600/90 disabled:opacity-40 rounded-xl py-2.5 text-xs font-semibold text-white transition-colors"
          >
            {labelLogging ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
            {labelLogging ? "רושם..." : "רשום מנה"}
          </button>
        </div>
      )}

      {labelError && (
        <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2" dir="rtl">
          <AlertCircle size={13} className="shrink-0" />
          {labelError}
        </div>
      )}
    </>
  )
}
