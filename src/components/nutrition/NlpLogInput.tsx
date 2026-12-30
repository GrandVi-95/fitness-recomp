"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Send, Loader2, CheckCircle2, AlertCircle, X, Camera, ScanLine, Lightbulb } from "lucide-react"
import KnownProductPicker from "@/components/dashboard/KnownProductPicker"
import {
  fromPowder,
  fromRecipe,
  stripProductWords,
  suggestProducts,
  type KnownChip,
  type SavedProduct,
} from "@/lib/knownProducts"
import { cn } from "@/lib/utils"
import { resizeImage } from "@/lib/image"
import { MEALS, CARD, type MacroTotals, type FoodItem, type ScanResult, type MealType } from "./types"
import { LabelScanButton, LabelScanPanel, type LabelScanFlowState } from "./LabelScanFlow"
import { VoiceButton, VoiceMealsReview, type VoiceLogFlowState } from "./VoiceLogFlow"

// ─────────────────────────────────────────────────────────────
// קלט NLP — רישום מזון חופשי: free-text log with saved-product chips, the
// meal selector, and the camera / voice / label-scan tool row.
// ─────────────────────────────────────────────────────────────

export default function NlpLogInput({
  nlpText,
  setNlpText,
  textareaRef,
  selectedMeal,
  setSelectedMeal,
  fetchToday,
  voice,
  label,
}: {
  nlpText: string
  setNlpText: React.Dispatch<React.SetStateAction<string>>
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  selectedMeal: MealType
  setSelectedMeal: (meal: MealType) => void
  fetchToday: () => Promise<void>
  voice: VoiceLogFlowState
  label: LabelScanFlowState
}) {
  // Known-product chips: saved products (exact label values) mixed into a
  // free-text / photo meal — only the rest of the meal is AI-estimated.
  const [knownChips, setKnownChips]       = useState<KnownChip[]>([])
  const [savedProducts, setSavedProducts] = useState<SavedProduct[] | null>(null)
  const [pickerFor, setPickerFor]         = useState<string | null>(null) // product key, "" = open list
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [lastAdded, setLastAdded] = useState<{ items: FoodItem[]; totals: MacroTotals; insight?: string } | null>(
    null
  )
  const scanInputRef = useRef<HTMLInputElement>(null)

  // Camera scan state
  const [scanLoading, setScanLoading] = useState(false)
  const [scanResult,  setScanResult]  = useState<ScanResult | null>(null)
  const [scanError,   setScanError]   = useState<string | null>(null)

  // ── מוצרים שמורים (לצ'יפים של ערכים מדויקים) ─────────────
  const loadSavedProducts = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([
        fetch("/api/recipes").then((x) => (x.ok ? x.json() : { recipes: [] })),
        fetch("/api/proteins").then((x) => (x.ok ? x.json() : { proteins: [] })),
      ])
      setSavedProducts([
        ...(r.recipes ?? []).map(fromRecipe),
        ...(p.proteins ?? []).map(fromPowder),
      ])
    } catch {
      setSavedProducts([])
    }
  }, [])
  useEffect(() => { void loadSavedProducts() }, [loadSavedProducts])

  const productSuggestions = savedProducts
    ? suggestProducts(nlpText, savedProducts, new Set(knownChips.map((c) => c.productKey)))
    : []

  const handleAddChip = (chip: KnownChip, product: SavedProduct) => {
    setKnownChips((prev) => [...prev, chip])
    // The saved product replaces its free-text mention, so the AI doesn't
    // estimate it a second time.
    setNlpText((t) => stripProductWords(t, product))
    setPickerFor(null)
  }

  // ── שליחת קלט NLP ───────────────────────────────────────
  const handleParse = async () => {
    if ((!nlpText.trim() && knownChips.length === 0) || parsing) return
    setParsing(true)
    setParseError(null)
    setLastAdded(null)

    const chipItems = knownChips.map((c) => ({
      name:     c.name,
      quantity: c.amount,
      unit:     c.label.replace(/^[\d.,]+\s*/, "") || c.mode,
      calories: c.calories,
      protein:  c.protein,
      carbs:    c.carbs,
      fat:      c.fat,
      sugar:    c.sugar,
      fiber:        null,
      saturatedFat: null,
    }))

    try {
      const res = await fetch("/api/nutrition/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Chips only → exact direct log (no AI). Text (+ chips) → the AI
        // estimates the text and the chips are added with exact values.
        body: JSON.stringify(
          nlpText.trim()
            ? { text: nlpText, mealType: selectedMeal, knownItems: chipItems }
            : { directItems: chipItems, mealType: selectedMeal },
        ),
      })
      const data = await res.json()

      if (!res.ok) {
        setParseError(data.error ?? "שגיאה בעיבוד")
        return
      }

      setLastAdded({ items: data.items, totals: data.totals, insight: data.insight })
      setNlpText("")
      setKnownChips([])
      await fetchToday()
    } catch {
      setParseError("שגיאת חיבור — נסה שוב")
    } finally {
      setParsing(false)
    }
  }

  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setScanLoading(true)
    setScanResult(null)
    setScanError(null)
    try {
      // Downscale first — raw camera photos blow past the request-body limit
      const imageBase64 = await resizeImage(file)
      const res  = await fetch("/api/ai/analyze-image", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ imageBase64, knownNames: knownChips.map((c) => c.name) }),
      })
      const data = await res.json()
      if (!res.ok) {
        setScanError(data.error ?? "שגיאה בניתוח התמונה")
        return
      }
      const result = data as ScanResult
      setScanResult(result)
      // Auto-fill the NLP text field with the detected items so the user can
      // review/edit before the normal text pipeline re-parses & logs them.
      setNlpText(
        (result.items ?? []).map((it) => `${it.name} ${it.quantity}${it.unit}`).join(", "),
      )
      requestAnimationFrame(() => {
        const el = textareaRef.current
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" })
      })
    } catch {
      setScanError("שגיאה בניתוח התמונה — נסה שוב")
    } finally {
      setScanLoading(false)
      if (scanInputRef.current) scanInputRef.current.value = ""
    }
  }

  return (
    <div className={cn(CARD, "p-6 space-y-3")}>
      <div>
        <p className="text-sm font-semibold text-gray-900">רישום מהיר בעברית חופשית</p>
        <p className="text-xs text-gray-500 mt-0.5">
          לדוגמה:{" "}
          <span className="text-[#007AFF] italic">
            &quot;אכלתי 200 גרם טופו עם אורז מלא ואדממה&quot;
          </span>
        </p>
      </div>

      {/* בחירת ארוחה */}
      <div className="flex gap-1.5 flex-wrap">
        {MEALS.map(({ type, label, emoji }) => (
          <button
            key={type}
            onClick={() => setSelectedMeal(type)}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border",
              selectedMeal === type
                ? "bg-[#007AFF] border-[#007AFF] text-white"
                : "bg-transparent border-gray-200 text-gray-500 hover:border-gray-300"
            )}
          >
            <span>{emoji}</span> {label}
          </button>
        ))}
      </div>

      {/* צ'יפים: מוצרים שמורים בערכים מדויקים */}
      {knownChips.length > 0 && (
        <div className="flex flex-wrap gap-1.5" dir="rtl">
          {knownChips.map((c, i) => (
            <span
              key={`${c.productKey}-${i}`}
              className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 text-[11px] text-gray-700 rounded-full ps-2.5 pe-1 py-1"
              title="ערכים מדויקים מהתווית השמורה"
            >
              📦 <span className="font-medium max-w-[9rem] truncate">{c.name}</span>
              <span className="text-gray-400">· {c.label} · {c.calories} קק&quot;ל · {c.protein} גר&apos; ח&apos;</span>
              <button
                onClick={() => setKnownChips((prev) => prev.filter((_, j) => j !== i))}
                className="p-0.5 text-gray-400 hover:text-[#FF3B30]"
                aria-label={`הסר ${c.name}`}
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* הצעה: זוהה מוצר שמור בטקסט / בתמונה */}
      {productSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]" dir="rtl">
          <span className="text-gray-500">יש לך את זה שמור:</span>
          {productSuggestions.map((p) => (
            <button
              key={p.key}
              onClick={() => setPickerFor(p.key)}
              className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-1 hover:bg-amber-100"
            >
              📦 השתמש ב-{p.name.length > 22 ? `${p.name.slice(0, 22)}…` : p.name} (מדויק)
            </button>
          ))}
        </div>
      )}

      {/* שדה קלט */}
      <div className="flex gap-2 items-end">
        <div className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 focus-within:border-[#007AFF] transition-colors">
          <textarea
            ref={textareaRef}
            rows={2}
            value={nlpText}
            onChange={(e) => setNlpText(e.target.value)}
            maxLength={4000}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleParse()
              }
            }}
            placeholder={knownChips.length ? "ומה עוד? (השאר ריק אם זה הכול)" : "מה אכלת?"}
            disabled={parsing}
            className="w-full bg-transparent text-base text-gray-900 focus:outline-none placeholder:text-gray-300 disabled:opacity-50 resize-none"
            dir="rtl"
          />
        </div>
        <button
          onClick={handleParse}
          disabled={(!nlpText.trim() && knownChips.length === 0) || parsing}
          className="bg-[#007AFF] hover:bg-[#007AFF]/90 disabled:opacity-40 rounded-xl px-4 h-14 flex items-center justify-center transition-colors shrink-0"
          aria-label="שלח"
        >
          {parsing ? <Loader2 size={18} className="animate-spin text-white" /> : <Send size={18} className="text-white" />}
        </button>
      </div>

      {/* סריקת ארוחה — מצלמה + הקלטת קול */}
      <div className="space-y-2">
        <input
          ref={scanInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleScan}
        />
        <button
          onClick={() => { setPickerFor(""); if (!savedProducts) void loadSavedProducts() }}
          disabled={parsing}
          className="w-full flex items-center justify-center gap-2 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 border border-gray-200 hover:border-[#007AFF]/40 rounded-xl py-2 text-xs font-medium text-gray-500 hover:text-[#007AFF] transition-colors"
        >
          📦 מהמוצרים שלי — הוסף מוצר שמור בערכים מדויקים
        </button>
        <div className="flex gap-2">
          {/* Camera button */}
          <button
            onClick={() => scanInputRef.current?.click()}
            disabled={scanLoading || parsing || voice.voiceState !== "idle"}
            className="flex-1 flex items-center justify-center gap-2 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200 hover:border-emerald-300 rounded-xl py-2 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors"
          >
            {scanLoading ? (
              <>
                <Loader2 size={13} className="animate-spin text-emerald-500" />
                <span className="text-emerald-600">מנתח...</span>
              </>
            ) : (
              <>
                <Camera size={13} className="text-emerald-500" />
                מצלמה
              </>
            )}
          </button>
          <VoiceButton flow={voice} disabled={parsing || scanLoading} />
          <LabelScanButton flow={label} busy={parsing || scanLoading || voice.voiceState !== "idle"} />
        </div>

        {pickerFor !== null && (
          <KnownProductPicker
            products={savedProducts}
            initialProductKey={pickerFor || undefined}
            onClose={() => setPickerFor(null)}
            onAdd={handleAddChip}
          />
        )}

        <LabelScanPanel flow={label} />

        {scanResult && (() => {
          const t = scanResult.items.reduce(
            (acc, it) => ({
              calories: acc.calories + it.calories,
              protein:  acc.protein  + it.protein,
              carbs:    acc.carbs    + it.carbs,
              fat:      acc.fat      + it.fat,
            }),
            { calories: 0, protein: 0, carbs: 0, fat: 0 },
          )
          return (
            <div className="bg-teal-50 border border-teal-100 rounded-xl p-3 space-y-1.5" dir="rtl">
              <p className="text-[11px] text-teal-600 font-semibold flex items-center gap-1.5">
                <ScanLine size={12} /> זוהו {scanResult.items.length} פריטים — הועברו לשדה הקלט
              </p>
              <ul className="space-y-0.5">
                {scanResult.items.map((item, i) => (
                  <li key={i} className="text-xs text-gray-500">
                    · {item.name}{" "}
                    <span className="text-gray-400">({item.quantity}{item.unit})</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold pt-0.5">
                <span className="text-orange-500">
                  {Math.round(t.calories)} קק&quot;ל
                  {scanResult.calorieRange && (
                    <span className="text-gray-400 font-normal">
                      {" "}(טווח {scanResult.calorieRange.low}–{scanResult.calorieRange.high})
                    </span>
                  )}
                </span>
                <span className="text-[#007AFF]">{Math.round(t.protein)}ג&apos; חלב&apos;</span>
                <span className="text-emerald-600">{Math.round(t.carbs)}ג&apos; פחמ&apos;</span>
                <span className="text-amber-600">{Math.round(t.fat)}ג&apos; שומן</span>
              </div>
              {scanResult.insight && (
                <p className="flex items-start gap-1.5 text-[11px] text-[#FF9500] bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5 mt-1">
                  <Lightbulb size={12} className="shrink-0 mt-0.5 text-[#FF9500]" />
                  {scanResult.insight}
                </p>
              )}
            </div>
          )
        })()}

        {scanError && (
          <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2">
            <AlertCircle size={13} className="shrink-0" />
            {scanError}
          </div>
        )}

        <VoiceMealsReview flow={voice} />
      </div>

      {/* שגיאה */}
      {parseError && (
        <div className="flex items-center gap-2 text-xs text-[#FF3B30] bg-red-50 rounded-xl px-3 py-2">
          <AlertCircle size={14} className="shrink-0" />
          {parseError}
        </div>
      )}

      {/* תוצאת ניתוח */}
      {lastAdded && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#34C759] font-semibold">
            <CheckCircle2 size={14} />
            נוסף בהצלחה — {lastAdded.items.length} פריטים
          </div>
          <div className="flex gap-3 text-xs text-gray-500">
            <span className="text-orange-500 font-bold">
              {Math.round(lastAdded.totals.calories)} קק&quot;ל
            </span>
            <span className="text-[#007AFF] font-bold">
              {Math.round(lastAdded.totals.protein)} גר&apos; חלבון
            </span>
            <span className="text-emerald-600">{Math.round(lastAdded.totals.carbs)} גר&apos; פחמ&apos;</span>
            <span className="text-amber-600">{Math.round(lastAdded.totals.fat)} גר&apos; שומן</span>
          </div>
          <ul className="space-y-0.5">
            {lastAdded.items.map((item, i) => (
              <li key={i} className="text-xs text-gray-700">
                · {item.name}{" "}
                <span className="text-gray-400">
                  ({item.quantity} {item.unit})
                </span>
              </li>
            ))}
          </ul>
          {lastAdded.insight && (
            <p className="flex items-start gap-1.5 text-[11px] text-[#FF9500] bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5" dir="rtl">
              <Lightbulb size={12} className="shrink-0 mt-0.5 text-[#FF9500]" />
              {lastAdded.insight}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
