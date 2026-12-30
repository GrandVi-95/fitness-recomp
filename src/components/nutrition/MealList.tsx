"use client"

import { useState } from "react"
import { ChevronLeft, Plus, Loader2, Lightbulb, Pencil, Trash2, Check, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiJson, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { MEALS, type FoodItem, type MealType, type TodayData } from "./types"

// ─────────────────────────────────────────────────────────────
// שורת מזון — עם עריכה ומחיקה
// ─────────────────────────────────────────────────────────────

function FoodItemRow({
  item,
  isEditing,
  isDeleting,
  onEditStart,
  onEditSave,
  onEditCancel,
  onDelete,
}: {
  item: FoodItem
  isEditing: boolean
  isDeleting: boolean
  onEditStart: () => void
  onEditSave: (qty: number) => void
  onEditCancel: () => void
  onDelete: () => void
}) {
  const [showInsight, setShowInsight] = useState(false)

  if (isEditing) {
    return <FoodItemQtyEditor item={item} onSave={onEditSave} onCancel={onEditCancel} />
  }

  return (
    <div className={cn("py-1.5 transition-opacity", isDeleting && "opacity-30 pointer-events-none")}>
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <span className="text-sm text-gray-900 truncate flex items-center gap-1">
            {item.name}
            {item.insight && (
              <button
                onClick={() => setShowInsight((v) => !v)}
                className={cn(
                  "shrink-0 transition-colors",
                  showInsight ? "text-[#FF9500]" : "text-[#FF9500]/60 hover:text-[#FF9500]/80",
                )}
                aria-label="טיפ תזונתי מה-AI"
                title={item.insight}
              >
                <Lightbulb size={12} />
              </button>
            )}
          </span>
          <span className="text-xs text-gray-400">
            {item.quantity} {item.unit}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs text-gray-400">{Math.round(item.calories)} קק&quot;ל</span>
          <span className="text-xs text-[#007AFF] font-medium">{Math.round(item.protein)} ח&apos;</span>

          <button
            onClick={onEditStart}
            className="p-1 rounded text-gray-300 hover:text-[#007AFF] hover:bg-blue-50 transition-colors"
            aria-label="ערוך"
          >
            <Pencil size={12} />
          </button>

          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="p-1 rounded text-gray-300 hover:text-[#FF3B30] hover:bg-red-50 transition-colors"
            aria-label="מחק"
        >
          {isDeleting ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Trash2 size={12} />
          )}
        </button>
        </div>
      </div>

      {showInsight && item.insight && (
        <p className="text-[11px] text-[#FF9500] bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5 mt-1.5" dir="rtl">
          💡 {item.insight}
        </p>
      )}
    </div>
  )
}

// Quantity editor — mounted only while editing, so each edit starts from the
// item's current quantity (no state-syncing effect needed).
function FoodItemQtyEditor({
  item,
  onSave,
  onCancel,
}: {
  item: FoodItem
  onSave: (qty: number) => void
  onCancel: () => void
}) {
  const [qtyStr, setQtyStr] = useState(String(item.quantity))

  const qty = parseFloat(qtyStr) || 0
  const ratio = qty > 0 && item.quantity > 0 ? qty / item.quantity : 0
  const previewCal = Math.round(item.calories * ratio)
  const previewProt = Math.round(item.protein * ratio * 10) / 10

  return (
      <div className="py-2 space-y-2">
        {/* שם + ביטול */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-900 font-medium truncate flex-1 me-2">
            {item.name}
          </span>
          <button
            onClick={onCancel}
            className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors shrink-0"
            aria-label="ביטול"
          >
            <X size={14} />
          </button>
        </div>

        {/* שדה כמות + שמירה */}
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={qtyStr}
            min={0.1}
            step={1}
            onChange={(e) => setQtyStr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && qty > 0) onSave(qty)
              if (e.key === "Escape") onCancel()
            }}
            className="w-20 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-base text-center font-semibold text-gray-900 focus:outline-none focus:border-[#007AFF] focus:ring-1 focus:ring-[#007AFF]/20"
            autoFocus
            dir="ltr"
          />
          <span className="text-xs text-gray-400 shrink-0">{item.unit}</span>
          {qty > 0 && (
            <span className="text-xs text-gray-400 flex-1">
              ≈{" "}
              <span className="text-orange-500">{previewCal} קק&quot;ל</span>
              {" · "}
              <span className="text-[#007AFF]">{previewProt} ח&apos;</span>
            </span>
          )}
          <button
            onClick={() => qty > 0 && onSave(qty)}
            disabled={qty <= 0}
            className="p-1.5 rounded-lg bg-[#007AFF] hover:bg-[#007AFF]/90 disabled:opacity-40 text-white transition-colors shrink-0"
            aria-label="שמור"
          >
            <Check size={13} />
          </button>
        </div>
      </div>
  )
}

// ─────────────────────────────────────────────────────────────
// קטעי ארוחות — רשימת הפריטים של היום לפי ארוחה, עם עריכה ומחיקה
// ─────────────────────────────────────────────────────────────

export default function MealList({
  byMealType,
  loading,
  updateTodayData,
  fetchToday,
  onAddToMeal,
}: {
  byMealType: Record<string, FoodItem[]>
  loading: boolean
  updateTodayData: (updater: (prev: TodayData | null) => TodayData | null) => void
  fetchToday: () => Promise<void>
  /** "Add to <meal>" — selects the meal and focuses the log input */
  onAddToMeal: (type: MealType) => void
}) {
  const { showToast } = useToast()
  const [openMeal, setOpenMeal] = useState<string | null>(null)

  // Edit / delete state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())

  // ── עריכת פריט ──────────────────────────────────────────
  const handleEditSave = async (item: FoodItem, mealType: string, newQty: number) => {
    const ratio = newQty / item.quantity
    const updated: FoodItem = {
      ...item,
      quantity: newQty,
      calories: Math.round(item.calories * ratio),
      protein:  Math.round(item.protein  * ratio * 10) / 10,
      carbs:    Math.round(item.carbs    * ratio),
      fat:      Math.round(item.fat      * ratio * 10) / 10,
    }

    setEditingId(null)

    // Optimistic update
    updateTodayData((prev) => {
      if (!prev) return prev
      const newByMealType = { ...prev.byMealType }
      newByMealType[mealType] = (newByMealType[mealType] ?? []).map((i) =>
        i.id === item.id ? updated : i
      )
      const diff = {
        calories: updated.calories - item.calories,
        protein:  updated.protein  - item.protein,
        carbs:    updated.carbs    - item.carbs,
        fat:      updated.fat      - item.fat,
      }
      return {
        ...prev,
        byMealType: newByMealType,
        totals: {
          calories: Math.round(prev.totals.calories + diff.calories),
          protein:  Math.round((prev.totals.protein + diff.protein) * 10) / 10,
          carbs:    Math.round(prev.totals.carbs + diff.carbs),
          fat:      Math.round((prev.totals.fat + diff.fat) * 10) / 10,
        },
      }
    })

    try {
      await apiJson(`/api/nutrition/items/${item.id}`, "PUT", { quantity: newQty })
    } catch (e) {
      showToast({ title: "העדכון נכשל", subtitle: errorMessage(e), variant: "error" })
      await fetchToday() // revert the optimistic update
    }
  }

  // ── מחיקת פריט ──────────────────────────────────────────
  const handleDelete = async (item: FoodItem, mealType: string) => {
    setDeletingIds((prev) => new Set([...prev, item.id]))

    // Optimistic update
    updateTodayData((prev) => {
      if (!prev) return prev
      const newByMealType = { ...prev.byMealType }
      newByMealType[mealType] = (newByMealType[mealType] ?? []).filter((i) => i.id !== item.id)
      return {
        ...prev,
        byMealType: newByMealType,
        totals: {
          calories: Math.round(prev.totals.calories - item.calories),
          protein:  Math.round((prev.totals.protein - item.protein) * 10) / 10,
          carbs:    Math.round(prev.totals.carbs - item.carbs),
          fat:      Math.round((prev.totals.fat - item.fat) * 10) / 10,
        },
      }
    })

    try {
      await apiJson(`/api/nutrition/items/${item.id}`, "DELETE")
    } catch (e) {
      showToast({ title: "המחיקה נכשלה", subtitle: errorMessage(e), variant: "error" })
      await fetchToday() // revert the optimistic update
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    }
  }

  return (
    <>
    {/* ── קטעי ארוחות ──────────────────────────────────── */}
    {loading ? (
      <div className="flex justify-center py-8">
        <Loader2 size={20} className="animate-spin text-gray-400" />
      </div>
    ) : (
      <div className="space-y-3">
        {MEALS.map(({ type, label, emoji }) => {
          const items = byMealType[type] ?? []
          const mealCal = items.reduce((s, i) => s + i.calories, 0)
          const mealProt = items.reduce((s, i) => s + i.protein, 0)
          const isOpen = openMeal === type

          return (
            <div key={type} className="bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] overflow-hidden">
              {/* כותרת ארוחה */}
              <button
                onClick={() => setOpenMeal(isOpen ? null : type)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{emoji}</span>
                  <span className="text-sm font-semibold text-gray-900">{label}</span>
                  {items.length > 0 && (
                    <span className="text-[10px] bg-blue-50 text-[#007AFF] rounded-full px-1.5 py-0.5 font-medium">
                      {items.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {items.length > 0 && (
                    <div className="flex gap-2 text-xs">
                      <span className="text-gray-500">{Math.round(mealCal)} קק&quot;ל</span>
                      <span className="text-[#007AFF] font-medium">
                        {Math.round(mealProt)} גר&apos; ח&apos;
                      </span>
                    </div>
                  )}
                  {items.length === 0 && <span className="text-xs text-gray-300">ריק</span>}
                  <ChevronLeft
                    size={16}
                    className={cn(
                      "text-gray-300 transition-transform duration-200",
                      isOpen ? "rotate-90" : "rtl:-rotate-180"
                    )}
                  />
                </div>
              </button>

              {/* תוכן ארוחה */}
              {isOpen && (
                <div className="px-4 pb-3 border-t border-gray-100">
                  {items.length === 0 ? (
                    <p className="text-xs text-gray-300 py-2">עדיין לא נרשמו מאכלים.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {items.map((item) => (
                        <FoodItemRow
                          key={item.id}
                          item={item}
                          isEditing={editingId === item.id}
                          isDeleting={deletingIds.has(item.id)}
                          onEditStart={() => setEditingId(item.id)}
                          onEditSave={(qty) => handleEditSave(item, type, qty)}
                          onEditCancel={() => setEditingId(null)}
                          onDelete={() => handleDelete(item, type)}
                        />
                      ))}
                    </div>
                  )}
                  <button
                    onClick={() => onAddToMeal(type)}
                    className="w-full mt-2 flex items-center justify-center gap-1.5 border-2 border-dashed border-gray-200 hover:border-[#007AFF]/50 rounded-xl py-2 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <Plus size={13} /> הוסף ל{label}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    )}
    </>
  )
}
