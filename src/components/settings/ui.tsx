"use client"

import { useState } from "react"
import { Zap } from "lucide-react"
import { cn } from "@/lib/utils"

// ── Small shared components for the settings sections ────────────────────────

export function Toggle({
  enabled,
  onChange,
  label,
  disabled,
}: {
  enabled: boolean
  onChange: (v: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      onClick={() => onChange(!enabled)}
      disabled={disabled}
      className={cn(
        "relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-50",
        enabled ? "bg-[#007AFF]" : "bg-gray-200",
      )}
      aria-checked={enabled}
      aria-label={label}
    >
      <span
        className={cn(
          "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all",
          enabled ? "end-0.5 start-auto" : "start-0.5 end-auto",
        )}
      />
    </button>
  )
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-xs text-gray-400">{children}</label>
}

/** Numeric field that keeps a text draft while focused, so clearing the
 *  field doesn't snap to 0 ("08"). Valid numbers update the form live (for
 *  the target preview); on blur the value is parsed + clamped, and an empty /
 *  invalid draft reverts to the last value. */
export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  label?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const parse = (s: string) => parseFloat(s.replace(",", "."))
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))

  return (
    <div className="relative">
      <input
        type="text"
        inputMode={step < 1 ? "decimal" : "numeric"}
        aria-label={label}
        value={draft ?? String(value)}
        onFocus={(e) => { setDraft(String(value)); e.currentTarget.select() }}
        onChange={(e) => {
          setDraft(e.target.value)
          const n = parse(e.target.value)
          if (Number.isFinite(n)) onChange(n)
        }}
        onBlur={() => {
          const n = parse(draft ?? "")
          const next = Number.isFinite(n) ? clamp(n) : value
          // Only report real changes (e.g. focusing the weight field must not
          // mark it dirty and log a weigh-in).
          if (next !== value) onChange(next)
          setDraft(null)
        }}
        className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 text-center font-semibold focus:outline-none focus:border-[#007AFF]"
      />
      {unit && (
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[11px] text-gray-400">
          {unit}
        </span>
      )}
    </div>
  )
}

export function AutoBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#007AFF] bg-blue-50 border border-blue-100 rounded-full px-2 py-0.5">
      <Zap size={9} /> מחושב אוטומטית
    </span>
  )
}
