import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { DEMO_USER_ID } from "@/lib/constants"
import { AUTO_CLOSED_NOTE, autoCloseStaleSessionsSafe } from "@/lib/gym-server"

/** GET /api/gym/sessions/:sessionId
 * Status check used when the app reopens with a session still "active"
 * locally. Runs the forgotten-session cleanup first, then reports:
 *   { open: true }                                   — still running
 *   { open: false, autoClosed, setCount, workoutName } — finished / auto-closed
 *   { open: false, deleted: true }                   — empty, removed
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    await autoCloseStaleSessionsSafe(DEMO_USER_ID)

    const session = await db.workoutSession.findFirst({
      where: { id: sessionId, userId: DEMO_USER_ID },
      select: {
        completedAt: true,
        notes: true,
        workout: { select: { name: true } },
        _count: { select: { sets: true } },
      },
    })
    if (!session) return NextResponse.json({ open: false, deleted: true })
    if (!session.completedAt) return NextResponse.json({ open: true })
    return NextResponse.json({
      open: false,
      autoClosed: session.notes?.includes(AUTO_CLOSED_NOTE) ?? false,
      setCount: session._count.sets,
      workoutName: session.workout.name,
      completedAt: session.completedAt.toISOString(),
    })
  } catch (err) {
    console.error("[GET /api/gym/sessions/:id]", err)
    return NextResponse.json({ error: "שגיאה בבדיקת האימון" }, { status: 500 })
  }
}
