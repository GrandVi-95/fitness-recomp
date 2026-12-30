// ─── Gym session housekeeping (server only) ──────────────────────────────────
// Sessions the user forgot to finish are closed automatically, at the time of
// their LAST logged set — so duration, the completion day, reports and
// check-ins stay right. Started-but-empty sessions are simply deleted.
// Runs lazily (app open, gym page, starting a session) and from a nightly cron.

import { db } from "@/lib/db"
import { isSessionStale } from "@/lib/gymSession"

export { isSessionStale, SESSION_IDLE_CLOSE_MS } from "@/lib/gymSession"

/** Closing time = last set + this (the set itself takes a moment). */
const CLOSE_PADDING_MS = 2 * 60 * 1000

export const AUTO_CLOSED_NOTE = "נסגר אוטומטית"

export interface AutoClosedSession {
  sessionId: string
  workoutName: string
  setCount: number
  completedAt: Date | null // null = empty session, deleted
}

/** Closes (or deletes, when empty) every forgotten open session of the user. */
export async function autoCloseStaleSessions(userId: string, now: Date = new Date()): Promise<AutoClosedSession[]> {
  const open = await db.workoutSession.findMany({
    where: { userId, completedAt: null },
    select: {
      id: true,
      startedAt: true,
      notes: true,
      workout: { select: { name: true } },
      _count: { select: { sets: true } },
      sets: { orderBy: { loggedAt: "desc" }, take: 1, select: { loggedAt: true } },
    },
  })

  const closed: AutoClosedSession[] = []
  for (const s of open) {
    const lastSetAt = s.sets[0]?.loggedAt ?? null
    if (!isSessionStale(lastSetAt ?? s.startedAt, now)) continue

    if (!lastSetAt) {
      // Nothing logged — nothing to keep. Conditional, so a set arriving
      // right now (or a concurrent finish) wins.
      const { count } = await db.workoutSession.deleteMany({
        where: { id: s.id, completedAt: null, sets: { none: {} } },
      })
      if (count > 0) closed.push({ sessionId: s.id, workoutName: s.workout.name, setCount: 0, completedAt: null })
      continue
    }

    const completedAt = new Date(Math.min(lastSetAt.getTime() + CLOSE_PADDING_MS, now.getTime()))
    const durationMins = Math.max(0, Math.round((completedAt.getTime() - s.startedAt.getTime()) / 60_000))
    const { count } = await db.workoutSession.updateMany({
      where: { id: s.id, completedAt: null },
      data: {
        completedAt,
        durationMins,
        notes: s.notes ? `${s.notes} · ${AUTO_CLOSED_NOTE}` : AUTO_CLOSED_NOTE,
      },
    })
    if (count > 0) {
      closed.push({ sessionId: s.id, workoutName: s.workout.name, setCount: s._count.sets, completedAt })
    }
  }
  return closed
}

/** Same, but never throws — for opportunistic calls on page/API loads. */
export async function autoCloseStaleSessionsSafe(userId: string): Promise<AutoClosedSession[]> {
  try {
    return await autoCloseStaleSessions(userId)
  } catch (err) {
    console.error("[autoCloseStaleSessions]", err instanceof Error ? err.message : "unknown error")
    return []
  }
}
