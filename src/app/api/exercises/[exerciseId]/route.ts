import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { num, readJsonBody, ValidationError } from "@/lib/validate"

/** PATCH /api/exercises/:exerciseId
 * Body: { loadStepKg: number | null }
 * Sets the weight jump this exercise's machine/equipment allows (kg).
 * null clears it — the step is then learned from logged weights again.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ exerciseId: string }> },
) {
  try {
    const { exerciseId } = await params
    let loadStepKg: number | null
    try {
      const raw = await readJsonBody<{ loadStepKg?: unknown }>(request, 500)
      loadStepKg = raw?.loadStepKg == null ? null : Math.round(num(raw.loadStepKg, "loadStepKg", 0.25, 50) * 100) / 100
    } catch (err) {
      if (err instanceof ValidationError) {
        return NextResponse.json({ error: err.message }, { status: 400 })
      }
      throw err
    }

    const { count } = await db.exercise.updateMany({
      where: { id: exerciseId },
      data: { loadStepKg },
    })
    if (count === 0) {
      return NextResponse.json({ error: "תרגיל לא נמצא" }, { status: 404 })
    }
    return NextResponse.json({ ok: true, loadStepKg })
  } catch (err) {
    console.error("[PATCH /api/exercises/:id]", err)
    return NextResponse.json({ error: "שגיאה בשמירת קפיצת המשקל" }, { status: 500 })
  }
}
