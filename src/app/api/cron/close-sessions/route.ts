import { NextResponse } from "next/server"
import { isValidCronRequest } from "@/lib/auth"
import { DEMO_USER_ID } from "@/lib/constants"
import { autoCloseStaleSessions } from "@/lib/gym-server"

/** GET /api/cron/close-sessions — nightly (Vercel Cron, Bearer CRON_SECRET).
 *  Backup for the on-open cleanup: closes gym sessions left open so reports
 *  and check-ins never see a half-finished workout. */
export async function GET(request: Request) {
  // proxy.ts already lets only a valid cron bearer through on /api/cron/*
  // without a cookie; re-check so the route is safe on its own.
  if (!isValidCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    const closed = await autoCloseStaleSessions(DEMO_USER_ID)
    return NextResponse.json({
      ok: true,
      closed: closed.filter((c) => c.completedAt).length,
      deletedEmpty: closed.filter((c) => !c.completedAt).length,
    })
  } catch (err) {
    console.error("[cron/close-sessions]", err)
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
