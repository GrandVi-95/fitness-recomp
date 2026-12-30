import type { Goal } from "@/utils/nutrition-math"

// ── Constants ────────────────────────────────────────────────────────────────

export const AI_PROVIDERS = [
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai",    label: "OpenAI (GPT-4o)" },
  { value: "gemini",    label: "Google Gemini" },
]

export const ACTIVITY_LEVELS = [
  { value: 1.2,   label: "בעיקר יושב (×1.2)" },
  { value: 1.375, label: "קל — 1-2 ימי כושר/שבוע (×1.375)" },
  { value: 1.45,  label: "בינוני — 3 ימי כושר/שבוע (×1.45)" },
  { value: 1.55,  label: "פעיל — 4-5 ימי כושר/שבוע (×1.55)" },
  { value: 1.725, label: "מאוד פעיל — 6-7 ימים (×1.725)" },
  { value: 1.9,   label: "ספורטאי מקצועי (×1.9)" },
]

export const GOAL_OPTIONS: { value: Goal; label: string; hint: string }[] = [
  { value: "lean_gain", label: "עלייה רזה", hint: "עודף מתון (~5% מעל TDEE) — יעד: ‎+0.1 עד ‎+0.35% ממשקל הגוף בשבוע." },
  { value: "recomp",    label: "רה-קומפוזיציה", hint: "תחזוקה (TDEE) — משקל יציב, המותן והכוח מראים את ההתקדמות." },
  { value: "fat_loss",  label: "ירידה בשומן", hint: "גירעון (~15% מתחת ל-TDEE) — יעד: ‎−0.4 עד ‎−1.0% ממשקל הגוף בשבוע." },
]

// Shared "bento box" card treatment — matches the dashboard page / other pages.
export const CARD = "bg-white rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"

// Shared input classes — text-base (16px) so iOS Safari doesn't zoom on focus.
export const SELECT_CLASS =
  "w-full appearance-none bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:border-[#007AFF]"
export const TEXT_INPUT_CLASS =
  "w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none"

// ── Server data ──────────────────────────────────────────────────────────────

export interface SettingsData {
  name: string
  targetCalories: number
  targetProtein: number
  targetFats: number
  targetCarbs: number
  latestWeight: number | null
  calculatedProtein: number | null
  calculatedCalories: number | null
  aiProvider: string
  aiApiKeySet: boolean
  autoProteinGoal: boolean
  autoCalorieGoal: boolean
  smartAlertsEnabled: boolean
  showWeeklySummary: boolean
  height: number
  age: number
  gender: string
  activityMultiplier: number
  dietaryPreference: string
  reportEnabled: boolean
  reportEmail: string
  calorieAdjustmentOffset: number
  vacationMode: boolean
  creatineCalibrationActive: boolean
  creatineStartedAt: string | null
  creatineCalibrationDays: number
  goal: Goal
  trainingDaysPerWeek: number
  trendWeight: number | null
}

// ── Form state (one reducer, initialised from server data) ───────────────────

export interface SettingsForm {
  // Profile
  displayName: string
  dietaryPreference: string
  // Body profile
  weight: number
  /** A weigh-in is only logged when the user actually changes the weight. */
  weightDirty: boolean
  goal: Goal
  trainingDaysPerWeek: number
  height: number
  age: number
  gender: string
  activityMultiplier: number
  /** Persistent, cumulative bi-weekly check-in correction — read-only here
   *  (only the check-in engine changes it), shown so the formula breakdown is
   *  fully transparent. */
  calorieAdjustmentOffset: number
  // Nutrition auto toggles + manual overrides (used when auto is off)
  autoCalorieGoal: boolean
  autoProtein: boolean
  manualCalories: number
  manualProtein: number
  // AI
  aiProvider: string
  apiKey: string
  // Display
  smartAlertsEnabled: boolean
  showWeeklySummary: boolean
  // Modes
  vacationMode: boolean
  creatineCalibration: boolean
  // Weekly report
  reportEnabled: boolean
  reportEmail: string
}

export type SetField = <K extends keyof SettingsForm>(field: K, value: SettingsForm[K]) => void

export type FormAction =
  | { type: "load"; data: SettingsData }
  | { [K in keyof SettingsForm]: { type: "set"; field: K; value: SettingsForm[K] } }[keyof SettingsForm]
  | { type: "saved" }

export function formFromData(d: SettingsData): SettingsForm {
  return {
    displayName: d.name ?? "",
    dietaryPreference: d.dietaryPreference ?? "vegetarian",
    weight: d.latestWeight ?? 70,
    weightDirty: false,
    goal: d.goal ?? "lean_gain",
    trainingDaysPerWeek: d.trainingDaysPerWeek ?? 4,
    height: d.height,
    age: d.age,
    gender: d.gender,
    activityMultiplier: d.activityMultiplier,
    calorieAdjustmentOffset: d.calorieAdjustmentOffset ?? 0,
    autoCalorieGoal: d.autoCalorieGoal,
    autoProtein: d.autoProteinGoal,
    manualCalories: d.targetCalories,
    manualProtein: d.targetProtein,
    aiProvider: d.aiProvider,
    apiKey: "",
    smartAlertsEnabled: d.smartAlertsEnabled ?? true,
    showWeeklySummary: d.showWeeklySummary ?? true,
    vacationMode: d.vacationMode ?? false,
    creatineCalibration: d.creatineCalibrationActive ?? false,
    reportEnabled: d.reportEnabled ?? true,
    reportEmail: d.reportEmail ?? "",
  }
}

/** `null` until the server data loaded successfully — Save stays disabled
 *  so hardcoded defaults can never overwrite the real profile. */
export function formReducer(state: SettingsForm | null, action: FormAction): SettingsForm | null {
  switch (action.type) {
    case "load":
      return formFromData(action.data)
    case "set":
      if (!state) return state
      return {
        ...state,
        [action.field]: action.value,
        ...(action.field === "weight" ? { weightDirty: true } : {}),
      }
    case "saved":
      return state ? { ...state, apiKey: "", weightDirty: false } : state
  }
}

/** The PUT body for the main Save button. */
export function buildSaveBody(f: SettingsForm): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: f.displayName.trim(),
    aiProvider: f.aiProvider,
    autoCalorieGoal: f.autoCalorieGoal,
    autoProteinGoal: f.autoProtein,
    smartAlertsEnabled: f.smartAlertsEnabled,
    showWeeklySummary: f.showWeeklySummary,
    vacationMode: f.vacationMode,
    creatineCalibrationActive: f.creatineCalibration,
    dietaryPreference: f.dietaryPreference,
    reportEnabled: f.reportEnabled,
    reportEmail: f.reportEmail.trim(),
    goal: f.goal,
    trainingDaysPerWeek: f.trainingDaysPerWeek,
    // Body profile (a weigh-in is logged only when the weight was edited)
    ...(f.weightDirty ? { weight: f.weight } : {}),
    height: f.height,
    age: f.age,
    gender: f.gender,
    activityMultiplier: f.activityMultiplier,
    // Manual overrides — only sent when the matching auto flag is off
    ...(f.autoCalorieGoal ? {} : { targetCalories: f.manualCalories }),
    ...(f.autoProtein ? {} : { targetProtein: f.manualProtein }),
  }
  if (f.apiKey.trim()) body.aiApiKey = f.apiKey.trim()
  return body
}
