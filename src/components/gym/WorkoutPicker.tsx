"use client"

import { useState, useEffect } from "react"
import { Play, Dumbbell, Info } from "lucide-react"
import { useGymStore } from "@/store/gymStore"
import { cn } from "@/lib/utils"
import { apiFetch } from "@/lib/apiFetch"
import { MG_COLORS, MG_HE } from "./sessionUtils"

// ─────────────────────────────────────────────────────────────
// WorkoutPicker — בחירת אימון
// ─────────────────────────────────────────────────────────────

interface WorkoutOption {
  id: string
  name: string
  dayLabel: string
  environment?: "gym" | "home"
  muscleGroups: string[]
  exerciseCount: number
  lastSession: { date: string; durationMins: number | null } | null
}

export default function WorkoutPicker() {
  const [workouts, setWorkouts] = useState<WorkoutOption[] | null>(null)
  const [planName, setPlanName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState<string | null>(null)
  const [startError, setStartError] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState(false)
  // Environment toggle — persisted so the app opens where you train
  // (Rendered only after mount — GymPage gates on the client — so reading
  // localStorage in the initializer is safe.)
  const [environment, setEnvironment] = useState<"gym" | "home">(() => {
    if (typeof window === "undefined") return "gym"
    return localStorage.getItem("workout-environment") === "home" ? "home" : "gym"
  })

  const { startSession } = useGymStore()

  useEffect(() => {
    apiFetch<{ workouts?: WorkoutOption[]; planName?: string | null }>("/api/gym/workouts")
      .then((data) => {
        setWorkouts(data?.workouts ?? [])
        setPlanName(data?.planName ?? null)
      })
      .catch(() => {
        setWorkouts([])
        setFetchError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSetEnvironment = (env: "gym" | "home") => {
    localStorage.setItem("workout-environment", env)
    setEnvironment(env)
  }

  // Legacy workouts predate the environment column and default to "gym"
  const visibleWorkouts = workouts?.filter(
    (w) => (w.environment ?? "gym") === environment,
  )

  const handleStart = async (workoutId: string, workoutName: string) => {
    setStarting(workoutId)
    setStartError(null)
    try {
      const res = await fetch("/api/gym/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workoutId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStartError(data.error ?? "לא ניתן להתחיל את האימון — רענן ונסה שוב")
        setStarting(null)
        return
      }
      startSession({ sessionId: data.sessionId, workoutId, workoutName, exercises: data.exercises })
    } catch (err) {
      console.error("Failed to start session:", err)
      setStartError("שגיאת חיבור — נסה שוב")
      setStarting(null)
    }
  }

  return (
    <div className="bg-[#F9FAFB] px-4 py-5 space-y-5 max-w-lg mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2 text-gray-900">
          <Dumbbell size={22} className="text-[#007AFF]" />
          {environment === "gym" ? "מצב חדר כושר" : "מצב אימון ביתי"}
        </h1>
        {planName && (
          <p className="text-sm text-gray-500 mt-0.5">{planName}</p>
        )}
        {startError && (
          <p className="text-xs text-[#FF3B30] mt-2" role="alert">{startError}</p>
        )}
      </div>

      {/* ── Toggle: חדר כושר / אימון ביתי ──────────────────── */}
      <div className="flex items-center gap-2 bg-gray-100 rounded-2xl p-1.5" dir="rtl">
        <button
          onClick={() => handleSetEnvironment("gym")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
            environment === "gym"
              ? "bg-[#007AFF] text-white shadow-lg shadow-blue-500/25"
              : "text-gray-500 hover:text-gray-700",
          )}
        >
          <span>🏋️</span> חדר כושר
        </button>
        <button
          onClick={() => handleSetEnvironment("home")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
            environment === "home"
              ? "bg-teal-500 text-white shadow-lg shadow-teal-500/25"
              : "text-gray-500 hover:text-gray-700",
          )}
        >
          <span>🏡</span> אימון ביתי
        </button>
      </div>
      {environment === "home" && (
        <p className="text-[11px] text-gray-400 text-center -mt-3" dir="rtl">
          מעקב ביתי נפרד לחלוטין — לא משפיע על היסטוריית חדר הכושר
        </p>
      )}

      {fetchError && (
        <div className="bg-red-50 border border-red-100 rounded-2xl p-3 flex items-center gap-2 text-sm text-[#FF3B30]">
          <Info size={16} /> לא ניתן לטעון אימונים. בדוק את החיבור שלך.
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-32 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : visibleWorkouts?.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] p-6 text-center">
          <p className="text-gray-500">
            {environment === "home"
              ? "לא נמצאו אימונים ביתיים."
              : "לא נמצאו תוכניות אימון."}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            צור תוכנית תחילה בלשונית האימונים.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleWorkouts?.map((w) => (
            <div
              key={w.id}
              className="bg-white rounded-2xl shadow-[0_4px_16px_rgb(0,0,0,0.04)] p-4 space-y-3"
            >
              <div>
                <h3 className="font-bold text-xl leading-tight text-gray-900">{w.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {w.exerciseCount} תרגילים
                  {w.lastSession ? (
                    <>
                      {" · "}אחרון:{" "}
                      <span className="text-gray-700">{w.lastSession.date}</span>
                      {w.lastSession.durationMins != null && (
                        <span className="text-gray-400">
                          {" "}({w.lastSession.durationMins} דקות)
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[#FF9500]"> · אימון ראשון!</span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {w.muscleGroups.map((m) => (
                  <span
                    key={m}
                    className={cn(
                      "text-[11px] font-medium px-2 py-0.5 rounded-full",
                      MG_COLORS[m] ?? "bg-gray-100 text-gray-600"
                    )}
                  >
                    {MG_HE[m] ?? m}
                  </span>
                ))}
              </div>

              <button
                onClick={() => handleStart(w.id, w.name)}
                disabled={starting != null}
                className={cn(
                  "w-full rounded-xl py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition-colors",
                  starting === w.id
                    ? "bg-[#007AFF] text-white opacity-70 cursor-wait"
                    : starting != null
                    ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                    : "bg-[#007AFF] text-white hover:opacity-90 active:opacity-80"
                )}
              >
                {starting === w.id ? (
                  <>
                    <span className="animate-spin inline-block">◌</span>
                    טוען...
                  </>
                ) : (
                  <>
                    <Play size={15} fill="currentColor" /> התחל {w.name}
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
