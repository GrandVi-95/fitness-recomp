// Pure rule for "this gym session was forgotten" — shared by the server
// cleanup (lib/gym-server.ts) and tests. No DB imports.

import { localDateStr } from "@/lib/time"

/** No set logged for this long → the session is considered forgotten. */
export const SESSION_IDLE_CLOSE_MS = 3 * 60 * 60 * 1000
/** Across a local midnight, a shorter idle gap is enough (a workout that
 *  genuinely crosses midnight keeps logging sets and is never this idle). */
export const SESSION_IDLE_CLOSE_NEXT_DAY_MS = 60 * 60 * 1000
/** Whether a session whose last activity was at `lastActivity` is forgotten. */
export function isSessionStale(lastActivity: Date, now: Date = new Date()): boolean {
  const idle = now.getTime() - lastActivity.getTime()
  if (idle > SESSION_IDLE_CLOSE_MS) return true
  return idle > SESSION_IDLE_CLOSE_NEXT_DAY_MS && localDateStr(lastActivity) !== localDateStr(now)
}

