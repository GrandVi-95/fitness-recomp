"use client"

import { useState, useRef } from "react"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"

// ─────────────────────────────────────────────────────────────
// StepperInput — קלט ידידותי למגע
// ─────────────────────────────────────────────────────────────

export default function StepperInput({
  label,
  value,
  onAdjust,
  onSet,
  step,
  min,
  isDecimal,
  compact,
}: {
  label: string
  value: number
  onAdjust: (delta: number) => void
  onSet: (value: number) => void
  step: number
  min: number
  isDecimal?: boolean
  // Smaller footprint for side-by-side super-set columns on mobile widths.
  compact?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [inputVal, setInputVal] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const openEdit = () => {
    setInputVal(isDecimal ? value.toFixed(1) : String(value))
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 40)
  }

  const commitEdit = () => {
    const parsed = parseFloat(inputVal)
    if (!isNaN(parsed)) onSet(Math.max(min, parsed))
    setEditing(false)
  }

  // Handles +/- button presses:
  // · e.preventDefault() stops the browser from moving focus away from any
  //   currently-focused element, so the first tap always fires immediately.
  // · If the centre value is in edit mode we commit whatever the user typed
  //   first, then apply the delta — prevents commitEdit(onBlur) from
  //   overwriting the adjusted value.
  const handleAdjust = (e: React.PointerEvent, delta: number) => {
    e.preventDefault()
    if (editing) {
      const parsed = parseFloat(inputVal)
      if (!isNaN(parsed)) onSet(Math.max(min, parsed))
      setEditing(false)
    }
    onAdjust(delta)
  }

  return (
    <div className={cn("flex-1 bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] flex flex-col gap-2.5", compact ? "p-2" : "p-3")}>
      <p className={cn(
        "text-gray-400 font-semibold uppercase tracking-wider px-1 truncate",
        compact ? "text-[9px]" : "text-[11px]"
      )}>
        {label}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`הפחת ${label}`}
          onPointerDown={(e) => handleAdjust(e, -step)}
          className={cn(
            "rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-[#007AFF] flex items-center justify-center shrink-0 transition-colors select-none",
            compact ? "w-9 h-9" : "w-12 h-12"
          )}
        >
          <Minus size={compact ? 15 : 20} className="text-gray-500" strokeWidth={2.5} />
        </button>

        <button
          type="button"
          aria-label={`ערוך ${label}`}
          onClick={openEdit}
          className={cn(
            "flex-1 flex items-center justify-center rounded-xl bg-gray-50 border border-gray-200 hover:border-[#007AFF]/60 focus-within:border-[#007AFF] transition-colors overflow-hidden",
            compact ? "h-9" : "h-12"
          )}
        >
          {editing ? (
            <input
              ref={inputRef}
              type="number"
              inputMode={isDecimal ? "decimal" : "numeric"}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.stopPropagation(); commitEdit() }
                if (e.key === "Escape") setEditing(false)
              }}
              className={cn(
                "w-full text-center font-black bg-transparent focus:outline-none px-1 text-gray-900",
                compact ? "text-base" : "text-xl"
              )}
            />
          ) : (
            <span className={cn("font-black tabular-nums select-none text-gray-900", compact ? "text-base" : "text-xl")}>
              {isDecimal ? value.toFixed(1) : value}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={`הוסף ${label}`}
          onPointerDown={(e) => handleAdjust(e, step)}
          className={cn(
            "rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-[#007AFF] flex items-center justify-center shrink-0 transition-colors select-none",
            compact ? "w-9 h-9" : "w-12 h-12"
          )}
        >
          <Plus size={compact ? 15 : 20} className="text-gray-500" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}
