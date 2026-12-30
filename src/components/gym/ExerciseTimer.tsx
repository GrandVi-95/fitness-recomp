"use client"

import { useState, useEffect, useRef } from "react"
import { Play, Pause, CheckCircle2, Timer, RotateCcw } from "lucide-react"
import { formatElapsed } from "./sessionUtils"

// ─────────────────────────────────────────────────────────────
// ExerciseTimer — שעון עצר לתרגילים סטטיים (פלאנק וכו')
// ─────────────────────────────────────────────────────────────

export default function ExerciseTimer({ onLogTime }: { onLogTime?: (secs: number) => void }) {
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const start = () => {
    if (running) return
    setRunning(true)
    intervalRef.current = setInterval(() => setElapsed((e) => e + 1), 1000)
  }

  const pause = () => {
    if (!running) return
    setRunning(false)
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
  }

  const reset = () => {
    pause()
    setElapsed(0)
    setRunning(false)
  }

  const logTime = () => {
    if (elapsed === 0) return
    pause()
    onLogTime?.(elapsed)
    // Reset after logging so the timer is ready for the next hold
    setElapsed(0)
    setRunning(false)
  }

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current)
  }, [])

  return (
    <div className="bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] px-4 py-3 flex items-center gap-3">
      <Timer size={14} className="text-teal-500 shrink-0" />
      <span className="font-mono text-lg font-black tabular-nums text-teal-600 w-14 select-none">
        {formatElapsed(elapsed)}
      </span>
      <p className="text-[11px] text-gray-400 flex-1">טיימר תרגיל</p>
      <div className="flex gap-1.5">
        {elapsed > 0 && onLogTime && (
          <button
            onClick={logTime}
            className="h-8 px-2.5 rounded-lg bg-[#007AFF] hover:opacity-90 text-white text-[11px] font-semibold flex items-center gap-1 transition-colors"
            aria-label="שמור זמן"
          >
            <CheckCircle2 size={11} /> שמור
          </button>
        )}
        <button
          onClick={running ? pause : start}
          className="w-8 h-8 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-600 flex items-center justify-center transition-colors"
          aria-label={running ? "השהה" : "התחל"}
        >
          {running
            ? <Pause size={13} />
            : <Play size={13} fill="currentColor" />}
        </button>
        <button
          onClick={reset}
          disabled={elapsed === 0 && !running}
          className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-400 flex items-center justify-center transition-colors disabled:opacity-30"
          aria-label="אפס"
        >
          <RotateCcw size={13} />
        </button>
      </div>
    </div>
  )
}
