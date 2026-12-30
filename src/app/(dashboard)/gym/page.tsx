"use client"

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useSyncExternalStore,
} from "react"
import {
  CheckCircle2,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  Clock,
} from "lucide-react"
import { useGymStore, type SessionExercise } from "@/store/gymStore"
import RestTimerOverlay from "@/components/gym/RestTimerOverlay"
import FinishModal from "@/components/gym/FinishModal"
import ExerciseDemoCard from "@/components/gym/ExerciseDemoCard"
import ExerciseTimer from "@/components/gym/ExerciseTimer"
import WorkoutPicker from "@/components/gym/WorkoutPicker"
import {
  SuperSetHeader,
  SuperSetPrevCards,
  SuperSetDots,
  SuperSetInputs,
} from "@/components/gym/SuperSetView"
import {
  SingleExerciseHeader,
  SingleExercisePrevCard,
  SingleExerciseDots,
  SingleExerciseInputs,
  SingleExercisePrevHint,
} from "@/components/gym/SingleExerciseView"
import { exerciseRuntime, formatElapsed } from "@/components/gym/sessionUtils"
import { useSetLogger } from "@/hooks/useSetLogger"
import { useRestBeepUnlock } from "@/hooks/useRestBeep"
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock"
import { cn } from "@/lib/utils"
import { groupIntoItems, itemStartIndices } from "@/lib/superset"

// ─────────────────────────────────────────────────────────────
// Hooks / עזרים
// ─────────────────────────────────────────────────────────────

function useElapsedTime(startedAt: number | null): number {
  // Only wall-clock time is state (ticked by the interval); elapsed is derived.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!startedAt) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [startedAt])
  return startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
}

const noopSubscribe = () => () => {}

/** false during SSR / hydration, true on the client — the persisted store
 *  (localStorage) is only meaningful after mount. */
function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false)
}

// ─────────────────────────────────────────────────────────────
// עמוד ראשי — ניתוב בין מצבים
// ─────────────────────────────────────────────────────────────

export default function GymPage() {
  const mounted = useIsClient()

  const status     = useGymStore((s) => s.status)
  const restActive = useGymStore((s) => s.restActive)

  if (!mounted) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-[#F9FAFB]">
        <div className="w-8 h-8 rounded-full border-2 border-[#007AFF] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (status === "finished") return <FinishModal />
  if (status === "idle") return <WorkoutPicker />

  return (
    <>
      {restActive && <RestTimerOverlay />}
      <ActiveSession />
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// ActiveSession — ממשק האימון החי
// ─────────────────────────────────────────────────────────────


function ActiveSession() {
  // Granular selectors — each hook only re-renders this component when its
  // own slice changes.  Critically, rest-timer ticks (restActive/restStartedAt)
  // are NOT selected here, so the active session view stays still during rests.
  const sessionId      = useGymStore((s) => s.sessionId)
  const workoutName    = useGymStore((s) => s.workoutName)
  const exercises      = useGymStore((s) => s.exercises)
  const currentExIdx   = useGymStore((s) => s.currentExIdx)
  const loggedSets     = useGymStore((s) => s.loggedSets)
  const inputWeightKg      = useGymStore((s) => s.inputWeightKg)
  const inputReps          = useGymStore((s) => s.inputReps)
  const inputRpe           = useGymStore((s) => s.inputRpe)
  const inputDurationSecs  = useGymStore((s) => s.inputDurationSecs)
  const startedAt      = useGymStore((s) => s.startedAt)
  // Actions are stable references — selecting them individually never triggers re-renders
  const setRpe             = useGymStore((s) => s.setRpe)
  const moveItemAt         = useGymStore((s) => s.moveItemAt)
  const nextExercise       = useGymStore((s) => s.nextExercise)
  const postponeCurrent    = useGymStore((s) => s.postponeCurrent)
  const prevExercise       = useGymStore((s) => s.prevExercise)
  const markFinished       = useGymStore((s) => s.markFinished)
  const drainSync          = useGymStore((s) => s.drainSync)

  const [isWarmup, setIsWarmup] = useState(false)
  const [showRpe, setShowRpe] = useState(false)
  const [finishing, setFinishing] = useState(false)

  const elapsed = useElapsedTime(startedAt)

  // Offline-queued sets flush from the store itself (installPendingSetSync in
  // gymStore.ts) — on load, on `online` and when the app becomes visible —
  // whether or not a session is active.

  // Keep the screen on during the session (released when hidden / finished),
  // and unlock the rest-end beep on the first tap (iOS has no vibrate).
  useScreenWakeLock(true)
  useRestBeepUnlock()

  // Before finishing: wait for every in-flight set write and flush the
  // offline queue, so the finish summary counts all logged sets.
  const handleFinish = useCallback(async () => {
    setFinishing(true)
    try {
      await drainSync()
    } finally {
      setFinishing(false)
      markFinished()
    }
  }, [drainSync, markFinished])

  // Items group adjacent super-set pairs into one unit; currentExIdx always
  // lands on an item's first exercise (see moveItemAt/nextExercise/prevExercise
  // in the store), so `items[currentItemPos]` is always the active item.
  const items = useMemo(() => groupIntoItems(exercises), [exercises])
  const starts = useMemo(() => itemStartIndices(exercises), [exercises])
  const currentItemPos = starts.indexOf(currentExIdx)
  const currentItem = items[currentItemPos]
  const totalItems = items.length

  // Computed unconditionally (before the early return below) so hook order
  // stays stable across renders — mirrors items/starts above.
  const activeExercises: SessionExercise[] = useMemo(
    () => (!currentItem ? [] : currentItem.type === "superset" ? currentItem.exercises : [currentItem.exercise]),
    [currentItem]
  )
  const runtimes = useMemo(
    () => activeExercises.map((ex) =>
      exerciseRuntime(ex, loggedSets, inputWeightKg, inputReps, inputRpe, inputDurationSecs)
    ),
    [activeExercises, loggedSets, inputWeightKg, inputReps, inputRpe, inputDurationSecs]
  )

  const isSuperSet = currentItem?.type === "superset"

  // The single-exercise view below reads `currentEx`/`weight`/`reps`/etc. as
  // the "first (and possibly only) exercise of the current item" — for a
  // single item this is exactly the old single-exercise behaviour unchanged.
  const currentEx = activeExercises[0] as SessionExercise | undefined
  // Complete once every active exercise (both halves of a pair, or the one
  // single exercise) has reached its own target set count.
  const allSetsComplete = runtimes.length > 0 && runtimes.every((r) => r.allSetsComplete)
  const rpe = runtimes[0]?.rpe ?? 7

  // Super-set: which half is up next in the current round — the one with
  // fewer working sets that still has sets left (ties → first exercise).
  const nextInRound = useMemo(() => {
    let best = -1
    runtimes.forEach((r, i) => {
      if (r.allSetsComplete) return
      if (best === -1 || r.setsCompleted < runtimes[best].setsCompleted) best = i
    })
    return best
  }, [runtimes])

  // A super-set round is "partial" when one half is ahead of the other and
  // the lagging half still has sets to do.
  const roundPartial =
    isSuperSet &&
    runtimes.length === 2 &&
    runtimes[0].setsCompleted !== runtimes[1].setsCompleted &&
    !runtimes.some((r, i) => r.setsCompleted < runtimes[1 - i].setsCompleted && r.allSetsComplete)

  const sharedRest = Math.max(0, ...activeExercises.map((ex) => ex.restSeconds))

  const { logExercise, handleEndRound, handleLogHold } = useSetLogger({
    sessionId,
    activeExercises,
    runtimes,
    isWarmup,
    sharedRest,
    currentEx,
    rpe,
    loggedSets,
  })

  // Enter = תעד סט (super-set: the half that's up next in the round)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore auto-repeat (held key) and presses while the rest overlay is up.
      if (e.key !== "Enter" || e.repeat || allSetsComplete) return
      if (useGymStore.getState().restActive) return
      logExercise(isSuperSet ? Math.max(0, nextInRound) : 0)
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [logExercise, allSetsComplete, isSuperSet, nextInRound])

  // All hooks above — safe to bail out now.
  if (!currentItem || !currentEx) return null

  const warmupSets = runtimes[0].warmupSets
  const setsCompleted = runtimes[0].setsCompleted

  // Tracking mode — duration exercises (wall sit, plank taps) log seconds,
  // not weight×reps. reps_only (push-ups, pull-ups) keeps an optional
  // added-weight field defaulting to bodyweight (0).
  const isDuration = runtimes[0].isDuration

  // Average completion fraction across active exercises — drives the progress bar.
  const roundFraction =
    runtimes.reduce((sum, r, i) => sum + r.setsCompleted / activeExercises[i].targetSets, 0) /
    activeExercises.length

  return (
    <div className="bg-[#F9FAFB] px-4 py-4 max-w-lg mx-auto space-y-4">

      {/* ── כותרת אימון ─────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 truncate max-w-[55%]">
          <span className="text-gray-600 font-medium">{workoutName}</span>
          {" · "}תרגיל {currentItemPos + 1}/{totalItems}
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-xs text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg">
            {formatElapsed(elapsed)}
          </span>
          <button
            onClick={handleFinish}
            disabled={finishing}
            className="text-xs text-gray-400 hover:text-[#FF3B30] transition-colors font-medium px-2 disabled:opacity-50"
          >
            {finishing ? "מסנכרן..." : "סיים"}
          </button>
        </div>
      </div>

      {/* ── סרגל התקדמות ──────────────────────────────────────── */}
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-[#007AFF] rounded-full transition-all duration-500"
          style={{
            width: `${((currentItemPos + roundFraction) / totalItems) * 100}%`,
          }}
        />
      </div>

      {/* ── שם תרגיל (או זוג סופר-סט) ───────────────────────────── */}
      <div className="flex items-start gap-2.5">
        {/* סידור מחדש — מאפשר להזיז את הפריט הנוכחי (כולל הראשון) אם המכונה תפוסה */}
        <div className="flex flex-col gap-1 pt-1 shrink-0">
          <button
            onClick={() => moveItemAt(currentExIdx, -1)}
            disabled={currentItemPos === 0}
            className="w-7 h-7 rounded-lg bg-white border border-gray-200 hover:border-gray-300 shadow-[0_2px_8px_rgb(0,0,0,0.04)] flex items-center justify-center text-gray-400 hover:text-gray-700 disabled:opacity-20 disabled:pointer-events-none transition-colors"
            aria-label="הזז פריט זה למעלה"
            title="הזז למעלה"
          >
            <ArrowUp size={13} strokeWidth={2.5} />
          </button>
          <button
            onClick={postponeCurrent}
            disabled={currentItemPos === totalItems - 1}
            className="w-7 h-7 rounded-lg bg-white border border-gray-200 hover:border-gray-300 shadow-[0_2px_8px_rgb(0,0,0,0.04)] flex items-center justify-center text-gray-400 hover:text-gray-700 disabled:opacity-20 disabled:pointer-events-none transition-colors"
            aria-label="דחה תרגיל זה — עבור לתרגיל הבא ותחזור אליו אחריו"
            title="דחה — עבור לתרגיל הבא ותחזור לזה אחריו (למשל אם המכונה תפוסה)"
          >
            <ArrowDown size={13} strokeWidth={2.5} />
          </button>
        </div>

        {isSuperSet ? (
          <SuperSetHeader activeExercises={activeExercises} sharedRest={sharedRest} />
        ) : (
          <SingleExerciseHeader currentEx={currentEx} isDuration={isDuration} />
        )}
      </div>

      <ExerciseDemoCard names={isSuperSet ? activeExercises.map((e) => e.name) : [currentEx.name]} />

      {/* ╔══════════════════════════════════════════════════════╗
          ║  כרטיס ביצועים קודמים — הכי חשוב                    ║
          ╚══════════════════════════════════════════════════════╝ */}
      {isSuperSet ? (
        <SuperSetPrevCards activeExercises={activeExercises} runtimes={runtimes} />
      ) : (
        <SingleExercisePrevCard currentEx={currentEx} />
      )}

      {/* ── נקודות התקדמות סטים ─────────────────────────────── */}
      {isSuperSet ? (
        <SuperSetDots activeExercises={activeExercises} runtimes={runtimes} />
      ) : (
        <SingleExerciseDots currentEx={currentEx} runtime={runtimes[0]} allSetsComplete={allSetsComplete} />
      )}

      {/* ── תיעוד סט ─────────────────────────────────────────── */}
      {allSetsComplete ? (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 flex flex-col items-center gap-2">
          <CheckCircle2 size={30} className="text-[#34C759]" />
          <p className="font-bold text-[#34C759] text-lg">כל הסטים הושלמו!</p>
          <p className="text-xs text-gray-500">
            {currentItemPos < totalItems - 1
              ? `לחץ "תרגיל הבא" להמשך`
              : `לחץ "סיים אימון" כשמוכן`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* סט חימום ו-RPE */}
          <div className="flex items-center justify-between px-1">
            <button
              onClick={() => setIsWarmup((v) => !v)}
              className={cn(
                "flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors",
                isWarmup
                  ? "bg-gray-100 border-gray-300 text-gray-700"
                  : "bg-transparent border-gray-200 text-gray-400 hover:border-gray-300"
              )}
            >
              <span
                className={cn(
                  "w-3.5 h-3.5 rounded border-2 flex items-center justify-center shrink-0",
                  isWarmup
                    ? "bg-[#007AFF] border-[#007AFF]"
                    : "border-gray-300"
                )}
              >
                {isWarmup && (
                  <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                    <path
                      d="M1 4l2 2 4-4"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </span>
              סט חימום
            </button>

            <button
              onClick={() => setShowRpe((v) => !v)}
              className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              RPE {showRpe ? "▴" : "▾"}
            </button>
          </div>

          {/* ── קלט לפי סוג מעקב ─────────────────────────────── */}
          {isSuperSet ? (
            /* שני התרגילים זה לצד זה — עמודה לכל תרגיל, וכפתור תיעוד נפרד לכל אחד */
            <SuperSetInputs
              activeExercises={activeExercises}
              runtimes={runtimes}
              isWarmup={isWarmup}
              nextInRound={nextInRound}
              logExercise={logExercise}
            />
          ) : (
            <SingleExerciseInputs currentEx={currentEx} runtime={runtimes[0]} />
          )}

          {/* Previous performance hint near inputs (single-exercise view only —
              the super-set view already shows this in its mini cards above) */}
          {!isSuperSet && (
            <SingleExercisePrevHint currentEx={currentEx} isDuration={isDuration} />
          )}

          {/* RPE (מתקפל) — סט משותף, אז דירוג אחד חל על שני התרגילים בסופר-סט */}
          {showRpe && (
            <div className="flex items-center gap-2 px-1">
              <span className="text-[11px] text-gray-400 w-10 shrink-0">
                RPE
              </span>
              <div className="flex gap-1.5 flex-1">
                {[5, 6, 7, 8, 9, 10].map((r) => (
                  <button
                    key={r}
                    onClick={() => activeExercises.forEach((ex) => setRpe(ex.exerciseId, r))}
                    className={cn(
                      "flex-1 h-9 rounded-lg text-xs font-bold transition-colors",
                      rpe === r
                        ? r <= 7
                          ? "bg-[#34C759] text-white"
                          : r <= 9
                          ? "bg-[#FF9500] text-white"
                          : "bg-[#FF3B30] text-white"
                        : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ╔══════════════════════════════════════╗
              ║  כפתור תיעוד סט (תרגיל בודד)          ║
              ╚══════════════════════════════════════╝ */}
          {isSuperSet ? (
            roundPartial && !isWarmup && (
              /* סבב חלקי — אפשר לסיים אותו ידנית ולעבור למנוחה המשותפת */
              <button
                onClick={handleEndRound}
                className="w-full h-11 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-500 hover:border-gray-300 transition-colors"
              >
                <Clock size={15} /> סיים סבב ועבור למנוחה
              </button>
            )
          ) : (
            <button
              onClick={() => logExercise(0)}
              className={cn(
                "w-full h-16 rounded-2xl font-black text-[1.05rem] flex items-center justify-center gap-3 transition-all active:scale-[0.98] shadow-lg",
                isWarmup
                  ? "bg-gray-100 hover:bg-gray-200 border border-gray-200 text-gray-600 shadow-none"
                  : "bg-[#34C759] hover:opacity-90 active:opacity-80 text-white shadow-green-500/30"
              )}
            >
              <CheckCircle2 size={22} strokeWidth={2.5} />
              {isWarmup
                ? `תעד חימום ${warmupSets.length + 1}`
                : `תעד סט ${setsCompleted + 1} מתוך ${currentEx.targetSets}`}
            </button>
          )}
        </div>
      )}

      {/* ── טיימר תרגיל — key resets the component on exercise change ─────────── */}
      <ExerciseTimer key={currentExIdx} onLogTime={handleLogHold} />

      {/* ── תרגילים קרובים + סידור מחדש ────────────────────────── */}
      {items.slice(currentItemPos + 1).length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider px-1">
            קרובים
          </p>
          {items.slice(currentItemPos + 1).map((item, relIdx) => {
            const pos = currentItemPos + 1 + relIdx
            const startIdx = starts[pos]
            const isLast = pos === items.length - 1
            const itemExercises = item.type === "superset" ? item.exercises : [item.exercise]
            const name = itemExercises.map((e) => e.name).join(" 🔗 ")
            const meta = itemExercises.map((e) => `${e.targetSets} × ${e.targetReps}`).join(" · ")
            const firstPrev = itemExercises.find((e) => e.previousPerformance)?.previousPerformance
            return (
              <div
                key={startIdx}
                className={cn(
                  "border rounded-2xl px-3 py-2.5 flex items-center gap-2",
                  item.type === "superset"
                    ? "bg-blue-50 border-blue-100"
                    : "bg-white border-gray-100 shadow-[0_2px_10px_rgb(0,0,0,0.03)]"
                )}
              >
                {/* ↑ / ↓ reorder buttons — the first upcoming item can always move
                    up into the active slot (pos - 1 is always a valid target: it's
                    either the previous upcoming item or the current item) */}
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    onClick={() => moveItemAt(startIdx, -1)}
                    className="w-6 h-6 rounded flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    aria-label="הזז למעלה"
                  >
                    <ArrowUp size={11} strokeWidth={2.5} />
                  </button>
                  <button
                    onClick={() => moveItemAt(startIdx, 1)}
                    disabled={isLast}
                    className="w-6 h-6 rounded flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 disabled:pointer-events-none transition-colors"
                    aria-label="הזז למטה"
                  >
                    <ArrowDown size={11} strokeWidth={2.5} />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate text-gray-900">{name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{meta}</p>
                </div>

                {firstPrev ? (
                  <p className="text-xs text-[#007AFF] font-medium shrink-0">
                    {(firstPrev.topDurationSecs ?? 0) > 0
                      ? `${firstPrev.topDurationSecs} שנ'`
                      : firstPrev.topSetWeightKg > 0
                      ? `${firstPrev.topSetWeightKg} ק"ג`
                      : "BW"}
                  </p>
                ) : (
                  <p className="text-xs text-[#FF9500] shrink-0">פעם ראשונה</p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── ניווט ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <button
          onClick={prevExercise}
          disabled={currentItemPos === 0}
          className="flex items-center gap-1 bg-white border border-gray-200 hover:border-gray-300 rounded-2xl px-4 py-3 text-sm font-medium text-gray-500 disabled:opacity-25 disabled:pointer-events-none transition-colors"
        >
          <ChevronRight size={16} /> הקודם
        </button>

        <div className="flex-1" />

        {/* Machine taken? Postpone: the next exercise comes up now and this
            one moves right after it (sets already logged are kept). */}
        {!allSetsComplete && currentItemPos < totalItems - 1 && (
          <button
            onClick={postponeCurrent}
            className="flex items-center gap-1.5 bg-white border border-gray-200 hover:border-gray-300 rounded-2xl px-4 py-3 text-sm font-medium text-gray-600 transition-colors"
            title="המכונה תפוסה? עבור לתרגיל הבא ותחזור לזה אחריו"
          >
            ⏭ דחה תרגיל
          </button>
        )}

        {allSetsComplete &&
          (currentItemPos < totalItems - 1 ? (
            <button
              onClick={nextExercise}
              className="flex items-center gap-2 bg-[#007AFF] hover:opacity-90 active:opacity-80 text-white rounded-2xl px-5 py-3 text-sm font-bold transition-colors"
            >
              תרגיל הבא <ArrowLeft size={16} />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={finishing}
              className="flex items-center gap-2 bg-[#34C759] hover:opacity-90 disabled:opacity-60 text-white rounded-2xl px-5 py-3 text-sm font-bold transition-colors"
            >
              <CheckCircle2 size={16} /> {finishing ? "מסנכרן סטים..." : "סיים אימון"}
            </button>
          ))
        }
      </div>

      <div className="h-2" />
    </div>
  )
}