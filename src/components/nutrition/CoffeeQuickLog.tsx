"use client"

import { useState, useLayoutEffect } from "react"
import { Loader2, Check, Coffee, Settings } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  MILK_PRESETS,
  DEFAULT_MILK_PRESET_ID,
  DEFAULT_MILK_VOLUME_ML,
} from "@/lib/nutrition"

// ─────────────────────────────────────────────────────────────
// Coffee quick-log — one tap logs a coffee with the preferred milk; preset
// and volume persisted in localStorage. Renders the coffee + settings buttons
// (and the settings popover) inside the header's button cluster.
// ─────────────────────────────────────────────────────────────

export default function CoffeeQuickLog({
  onLogged,
  onError,
}: {
  onLogged: () => Promise<void>
  onError: (message: string | null) => void
}) {
  const [preferredMilkPreset, setPreferredMilkPreset] = useState(DEFAULT_MILK_PRESET_ID)
  const [defaultMilkVolumeMl, setDefaultMilkVolumeMl] = useState(DEFAULT_MILK_VOLUME_ML)
  const [coffeeLogging,       setCoffeeLogging]       = useState(false)
  const [coffeeSuccess,       setCoffeeSuccess]       = useState(false)
  const [showCoffeeSettings,  setShowCoffeeSettings]  = useState(false)

  // Restore coffee preferences from localStorage before first paint
  useLayoutEffect(() => {
    const preset = localStorage.getItem("coffee-milk-preset")
    const volume = localStorage.getItem("coffee-milk-volume")
    if (preset && MILK_PRESETS[preset]) setPreferredMilkPreset(preset)
    if (volume) setDefaultMilkVolumeMl(Number(volume) || DEFAULT_MILK_VOLUME_ML)
  }, [])

  const handleLogCoffee = async () => {
    if (coffeeLogging) return
    const preset = MILK_PRESETS[preferredMilkPreset]
    if (!preset) return
    setCoffeeLogging(true)
    setCoffeeSuccess(false)
    onError(null)
    const factor = defaultMilkVolumeMl / 100
    try {
      const res = await fetch("/api/nutrition/log", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          mealType:    "snack",
          directItems: [{
            name:     `קפה + ${preset.name} (${defaultMilkVolumeMl}מ"ל)`,
            calories: Math.round(preset.calories * factor * 10) / 10,
            protein:  Math.round(preset.protein  * factor * 10) / 10,
            carbs:    Math.round(preset.carbs    * factor * 10) / 10,
            fat:      Math.round(preset.fat      * factor * 10) / 10,
            sugar:    Math.round(preset.sugar    * factor * 10) / 10,
          }],
        }),
      })
      if (res.ok) {
        setCoffeeSuccess(true)
        await onLogged()
        setTimeout(() => setCoffeeSuccess(false), 2500)
      } else {
        onError("הקפה לא נרשם — נסה שוב")
      }
    } catch {
      onError("שגיאת חיבור — הקפה לא נרשם")
    } finally {
      setCoffeeLogging(false)
    }
  }

  const handleSetMilkPreset = (id: string) => {
    setPreferredMilkPreset(id)
    localStorage.setItem("coffee-milk-preset", id)
  }

  const handleSetMilkVolume = (vol: number) => {
    setDefaultMilkVolumeMl(vol)
    localStorage.setItem("coffee-milk-volume", String(vol))
  }

  return (
    <>
    <button
      onClick={handleLogCoffee}
      disabled={coffeeLogging}
      className={cn(
        "flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200",
        coffeeSuccess
          ? "bg-[#34C759] text-white"
          : "bg-gray-100 text-[#FF9500] hover:bg-gray-200 active:scale-95",
      )}
      title="רשום קפה עם חלב"
    >
      {coffeeLogging ? (
        <Loader2 size={16} className="animate-spin" />
      ) : coffeeSuccess ? (
        <Check size={16} />
      ) : (
        <Coffee size={16} />
      )}
    </button>
    <button
      onClick={() => setShowCoffeeSettings(v => !v)}
      className={cn(
        "flex items-center justify-center w-7 h-7 rounded-lg transition-all",
        showCoffeeSettings ? "bg-black text-white" : "text-gray-400 hover:text-gray-600",
      )}
      title="הגדרות קפה"
    >
      <Settings size={13} />
    </button>

    {showCoffeeSettings && (
      <>
        <div className="fixed inset-0 z-40" onClick={() => setShowCoffeeSettings(false)} />
        <div
          className="absolute right-0 top-full mt-2 w-64 bg-white border border-gray-100 rounded-2xl p-3 shadow-[0_8px_30px_rgb(0,0,0,0.08)] z-50 space-y-3"
          dir="rtl"
        >
          <p className="text-[11px] font-bold text-gray-500">סוג חלב</p>
          <div className="space-y-1">
            {Object.values(MILK_PRESETS).map(preset => (
              <button
                key={preset.id}
                onClick={() => handleSetMilkPreset(preset.id)}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all",
                  preferredMilkPreset === preset.id
                    ? "bg-orange-50 text-[#FF9500] font-semibold"
                    : "text-gray-500 hover:bg-gray-50",
                )}
              >
                <span>{preset.name}</span>
                <span className="text-[10px] text-gray-400">{preset.calories} קק&quot;ל/100מ&quot;ל</span>
              </button>
            ))}
          </div>
          <div>
            <p className="text-[11px] font-bold text-gray-500 mb-1.5">כמות (מ&quot;ל)</p>
            <div className="flex gap-1.5">
              {[100, 125, 150, 200].map(vol => (
                <button
                  key={vol}
                  onClick={() => handleSetMilkVolume(vol)}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all",
                    defaultMilkVolumeMl === vol
                      ? "bg-orange-50 text-[#FF9500]"
                      : "bg-gray-100 text-gray-500 hover:bg-gray-200",
                  )}
                >
                  {vol}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[10px] text-gray-400 text-center border-t border-gray-100 pt-2">
            {(() => {
              const p = MILK_PRESETS[preferredMilkPreset]
              const f = defaultMilkVolumeMl / 100
              return `${Math.round(p.calories * f)} קק"ל · ${Math.round(p.carbs * f * 10) / 10}ג' פחמ' · ${Math.round(p.protein * f * 10) / 10}ג' חלב'`
            })()}
          </p>
        </div>
      </>
    )}
    </>
  )
}
