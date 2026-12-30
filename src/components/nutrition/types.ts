// Shared types / constants for the nutrition page and its sub-components.

// ─────────────────────────────────────────────────────────────
// טיפוסים
// ─────────────────────────────────────────────────────────────

export interface MacroTotals {
  calories: number
  protein:  number
  carbs:    number
  fat:      number
  sugar?:   number
  // false → some item's sugar is unknown, so `sugar` is a lower bound
  sugarComplete?: boolean
}

// A single food item as parsed by AI, before it's been logged (no id yet) —
// shared shape for the image-scan and voice-scan review cards, one row per
// distinct food item rather than one aggregated line per meal/photo.
export interface DraftFoodItem {
  name:     string
  quantity: number
  unit:     string
  calories: number
  protein:  number
  carbs:    number
  fat:      number
  // Sub-nutrients: null = unknown (not estimated), distinct from a real 0
  sugar:         number | null
  fiber?:        number | null
  saturatedFat?: number | null
}

export interface ScanResult {
  items:    DraftFoodItem[]
  insight?: string   // AI nudge — reminder to verify scale-ambiguous weight estimates
  calorieRange?: { low: number; high: number } | null   // photo-portion uncertainty band
}

export interface VoiceMeal {
  mealName: string
  items:    DraftFoodItem[]
  insight?: string   // AI nudge — protein density tip or encouragement
}

export interface LabelScan {
  productName:     string          // editable by user before saving
  packageWeightG:  string          // editable, kept as string for the input field
  unitWeightG:     string          // from the label's למנה/ליחידה column, if present
  unitsPerPackage: string          // printed on package, or asked from the user
  per100g: {
    calories:      number
    protein:       number
    carbs:         number
    fat:           number
    // null = not printed on the label (unknown)
    sugar:         number | null
    fiber:         number | null
    saturatedFat:  number | null
  }
  confidence: "high" | "medium" | "low"
}

export interface FoodItem {
  id: string
  name: string
  quantity: number
  unit: string
  calories: number
  protein: number
  carbs: number
  fat: number
  insight?: string   // AI nudge for the meal this item belongs to
}

export interface PlannedMeal {
  logId:    string
  mealType: string
  name:     string
  totals:   { calories: number; protein: number; carbs: number; fat: number }
}

export interface TodayData {
  totals: MacroTotals
  byMealType: Record<string, FoodItem[]>
  // Planned (not yet eaten) meals — a forecast, never part of `totals`
  planned?: PlannedMeal[]
  plannedTotals?: { calories: number; protein: number; carbs: number; fat: number }
  targets: MacroTotals            // TODAY's targets (already training/rest adjusted)
  baseTargets?: MacroTotals       // average-day targets
  isTrainingDay?: boolean
  dayTypeSource?: "explicit" | "workout" | "unset"
  sugarReferenceG?: number        // total-sugar reference (not a hard limit)
}

// ─────────────────────────────────────────────────────────────
// מוגדר מראש: ארוחות
// ─────────────────────────────────────────────────────────────

export const MEALS = [
  { type: "breakfast",    label: "ארוחת בוקר",  emoji: "🌅" },
  { type: "lunch",        label: "צהריים",       emoji: "☀️" },
  { type: "dinner",       label: "ארוחת ערב",   emoji: "🌙" },
  { type: "snack",        label: "חטיפים",       emoji: "🍎" },
  { type: "pre_workout",  label: "לפני אימון",  emoji: "⚡" },
  { type: "post_workout", label: "לאחר אימון",  emoji: "💪" },
] as const

export type MealType = (typeof MEALS)[number]["type"]

// Shared "bento box" card treatment — matches the dashboard page / CheckInCard / Metrics page.
export const CARD = "bg-white rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"

// Parses a positive number from a text input, or null if empty/invalid/zero —
// shared by the page and the label-scan components.
export function posNum(s: string): number | null {
  const n = parseFloat(s)
  return Number.isFinite(n) && n > 0 ? n : null
}

// Scales a per-100g sub-nutrient; null (unknown) stays null.
export function scaleSub(per100: number | null, factor: number): number | null {
  return per100 === null ? null : Math.round(per100 * factor * 10) / 10
}

