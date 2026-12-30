import { test } from "node:test"
import assert from "node:assert/strict"
import {
  classifyPerfTrend,
  computeDayTargets,
  decideCheckIn,
  estimateOneRepMax,
  isCheckInDue,
  MIN_FAT_PER_KG,
  type CheckInDecisionInput,
} from "@/utils/nutrition-math"

test("estimateOneRepMax: display stays capped at 12 reps", () => {
  assert.equal(estimateOneRepMax(100, 1), 100)
  assert.equal(estimateOneRepMax(0, 10), 0)
  assert.equal(estimateOneRepMax(20, 12), estimateOneRepMax(20, 20))
})

test("classifyPerfTrend: more reps at the same load reads as up", () => {
  const prior = [
    { exerciseId: "a", weightKg: 20, reps: 12 },
    { exerciseId: "b", weightKg: 30, reps: 12 },
  ]
  const recent = [
    { exerciseId: "a", weightKg: 20, reps: 14 },
    { exerciseId: "b", weightKg: 30, reps: 14 },
  ]
  assert.equal(classifyPerfTrend(recent, prior), "up")
  assert.equal(classifyPerfTrend(prior, recent), "down")
  assert.equal(classifyPerfTrend(prior, prior), "stable")
  assert.equal(classifyPerfTrend(recent.slice(0, 1), prior), "unknown")
})

const kcal = (m: { protein: number; fat: number; carbs: number }) => m.protein * 4 + m.fat * 9 + m.carbs * 4

test("computeDayTargets: rest-day fat never drops below the floor", () => {
  const base = { calories: 2000, protein: 176, fat: 48, carbs: 216 }
  const rest = computeDayTargets(base, false, 4, 80)
  assert.equal(rest.calories, 1800)
  assert.ok(rest.fat >= Math.round(80 * MIN_FAT_PER_KG), `fat ${rest.fat}`)
  assert.equal(rest.fat, 48)
  assert.ok(kcal(rest) <= rest.calories)
  assert.ok(rest.carbs < base.carbs)
})

test("computeDayTargets: without a weight, a 0.9 g/kg base is floored at the 0.6 g/kg equivalent", () => {
  const base = { calories: 2600, protein: 176, fat: 72, carbs: 312 }
  const rest = computeDayTargets(base, false, 4)
  assert.ok(rest.fat >= 48 && rest.fat < 72)
  assert.ok(kcal(rest) <= rest.calories)
})

test("computeDayTargets: carbs clamped at 0 never let macros exceed calories", () => {
  const base = { calories: 1400, protein: 200, fat: 60, carbs: 10 }
  const rest = computeDayTargets(base, false, 4, 80)
  assert.ok(rest.carbs >= 0)
  assert.ok(rest.fat >= 48)
  assert.ok(kcal(rest) <= rest.calories, JSON.stringify(rest))
})

test("computeDayTargets: training day gets the bonus as carbs; weekly budget kept", () => {
  const base = { calories: 2500, protein: 180, fat: 70, carbs: 287 }
  const train = computeDayTargets(base, true, 4, 80)
  const rest = computeDayTargets(base, false, 4, 80)
  assert.equal(train.fat, base.fat)
  assert.ok(train.carbs > base.carbs)
  assert.ok(Math.abs(train.calories * 4 + rest.calories * 3 - base.calories * 7) <= 7)
  assert.deepEqual(computeDayTargets(base, true, 7, 80), base)
})

const baseInput: CheckInDecisionInput = {
  goal: "lean_gain",
  weightPctPerWeek: 0.2,
  weightTrend: "up",
  waistTrend: "stable",
  perfTrend: "stable",
  adherence: { loggedDays: 14, ratio: 1, adequate: true },
  previousRateVsGoal: null,
  previousWaistTrend: null,
  currentOffset: 0,
}

test("decideCheckIn: in range → no change", () => {
  assert.equal(decideCheckIn(baseInput).decision, "no_change")
})

test("decideCheckIn: lean gain too slow → +150", () => {
  const r = decideCheckIn({ ...baseInput, weightPctPerWeek: 0, weightTrend: "stable" })
  assert.equal(r.decision, "increase")
  assert.equal(r.offsetDelta, 150)
})

test("decideCheckIn: inadequate adherence → no change", () => {
  const r = decideCheckIn({
    ...baseInput,
    weightPctPerWeek: 0,
    weightTrend: "stable",
    adherence: { loggedDays: 5, ratio: 1, adequate: false },
  })
  assert.equal(r.decision, "no_change")
})

test("decideCheckIn: too fast with waist up → −150; creatine blocks the cut", () => {
  const input: CheckInDecisionInput = { ...baseInput, weightPctPerWeek: 0.6, weightTrend: "fast_gain", waistTrend: "up" }
  assert.equal(decideCheckIn(input).offsetDelta, -150)
  assert.equal(decideCheckIn({ ...input, creatineCalibrationActive: true }).decision, "no_change")
  assert.equal(decideCheckIn({ ...input, manualCalories: true }).decision, "no_change")
})

test("decideCheckIn: step shortened at the offset bound", () => {
  const r = decideCheckIn({ ...baseInput, weightPctPerWeek: 0, weightTrend: "stable", currentOffset: 400 })
  assert.equal(r.offsetDelta, 100)
  const r2 = decideCheckIn({ ...baseInput, weightPctPerWeek: 0, weightTrend: "stable", currentOffset: 500 })
  assert.equal(r2.decision, "no_change")
})

test("decideCheckIn: below band but waist down + strength up (recomp working) → no change", () => {
  const r = decideCheckIn({
    ...baseInput,
    weightPctPerWeek: 0,
    weightTrend: "stable",
    waistTrend: "down",
    perfTrend: "up",
  })
  assert.equal(r.decision, "no_change")
})

test("isCheckInDue uses Israel-local calendar days", () => {
  // Last check-in 23:30 Israel time (21:30Z, winter UTC+2) on Dec 1.
  const last = new Date("2026-12-01T21:30:00Z")
  // Only 13 days + 3h elapsed, but already local day 14 (Dec 15, 02:30).
  assert.equal(isCheckInDue(last, last, new Date("2026-12-15T00:30:00Z")), true)
  // Dec 14, 22:00 local — 13 local days.
  assert.equal(isCheckInDue(last, last, new Date("2026-12-14T20:00:00Z")), false)
  assert.equal(isCheckInDue(null, new Date("2026-12-20T10:00:00Z"), new Date("2026-12-30T10:00:00Z")), false)
})
