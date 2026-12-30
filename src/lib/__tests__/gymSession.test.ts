import { test } from "node:test"
import assert from "node:assert/strict"
import { isSessionStale } from "@/lib/gymSession"

const H = 3_600_000
// Israel is UTC+2 in winter: 21:00 UTC = 23:00 local, 23:00 UTC = 01:00 local next day
const at = (iso: string) => new Date(iso)

test("active session (recent set) is not stale", () => {
  assert.equal(isSessionStale(at("2026-12-30T10:00:00Z"), at("2026-12-30T11:00:00Z")), false)
})

test("idle more than 3 h on the same day is stale", () => {
  assert.equal(isSessionStale(at("2026-12-30T08:00:00Z"), at("2026-12-30T11:30:00Z")), true)
  assert.equal(isSessionStale(at("2026-12-30T08:00:00Z"), new Date(at("2026-12-30T08:00:00Z").getTime() + 3 * H - 60_000)), false)
})

test("a workout crossing midnight is not cut while sets keep coming", () => {
  // last set 23:50 local, now 00:10 local → 20 min idle
  assert.equal(isSessionStale(at("2026-12-30T21:50:00Z"), at("2026-12-30T22:10:00Z")), false)
})

test("next local day + over 1 h idle is stale", () => {
  // last set 23:00 local, now 00:30 local next day → 1.5 h idle
  assert.equal(isSessionStale(at("2026-12-30T21:00:00Z"), at("2026-12-30T22:30:00Z")), true)
})
