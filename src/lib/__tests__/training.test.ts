import { test } from "node:test"
import assert from "node:assert/strict"
import { computeProgression, plateStepKg, trainingWeekStreaks } from "@/lib/training"
import { getLocalWeekBounds } from "@/lib/time"

const set = (weightKg: number, reps: number) => ({ weightKg, reps, rpe: null, durationSecs: null })

test("plateStepKg per equipment", () => {
  assert.equal(plateStepKg("barbell"), 2.5)
  assert.equal(plateStepKg("dumbbell"), 2)
  assert.equal(plateStepKg("machine"), 5)
  assert.equal(plateStepKg("cable"), 2.5)
  assert.equal(plateStepKg("kettlebell"), 4)
  assert.equal(plateStepKg("bodyweight"), 1)
  assert.equal(plateStepKg("unknown"), 1)
})

function nextWeight(equipment: string, weightKg: number): number {
  const p = computeProgression({
    targetReps: "8-12",
    equipment,
    trackingType: "weight_reps",
    // top of range + 2 → big jumps (e.g. kettlebell 16 → 20) go straight up too
    sets: [set(weightKg, 14), set(weightKg, 14)],
    targetSets: 2,
  })
  assert.ok(p?.ready)
  return p!.suggestedWeightKg
}

test("computeProgression increments land on the equipment grid", () => {
  assert.equal(nextWeight("machine", 40), 45)
  assert.equal(nextWeight("machine", 100), 105)
  assert.equal(nextWeight("machine", 41), 45)
  assert.equal(nextWeight("barbell", 60), 62.5)
  assert.equal(nextWeight("barbell", 200), 205)
  assert.equal(nextWeight("dumbbell", 20), 22)
  assert.equal(nextWeight("cable", 30), 32.5)
  assert.equal(nextWeight("kettlebell", 16), 20)
  const cases: [string, number][] = [["machine", 73], ["barbell", 101], ["cable", 47], ["dumbbell", 13]]
  for (const [eq, w] of cases) {
    const n = nextWeight(eq, w)
    const step = plateStepKg(eq)
    assert.ok(n > w, `${eq} ${w} → ${n}`)
    assert.ok(Math.abs(n / step - Math.round(n / step)) < 1e-9, `${eq} ${w} → ${n} not a multiple of ${step}`)
  }
})

test("computeProgression: not ready → same load, +1 rep", () => {
  const p = computeProgression({
    targetReps: "8-12",
    equipment: "machine",
    trackingType: "weight_reps",
    sets: [set(40, 10), set(40, 9)],
  })
  assert.equal(p?.ready, false)
  assert.equal(p?.suggestedWeightKg, 40)
  assert.equal(p?.suggestedReps, 11)
})

test("trainingWeekStreaks: rep gains above 12 at the same load are not a stall", () => {
  const now = new Date("2026-12-30T10:00:00Z")
  const lift = (reps: number) => [
    { exerciseId: "squat", weightKg: 20, reps, exercise: { isCompound: true, trackingType: "weight_reps" } },
  ]
  const midWeek = (w: number) => new Date(getLocalWeekBounds(w, now).start.getTime() + 2 * 86400000)
  const progressing = [
    { completedAt: midWeek(1), sets: lift(16) },
    { completedAt: midWeek(2), sets: lift(14) },
    { completedAt: midWeek(3), sets: lift(12) },
  ]
  assert.equal(trainingWeekStreaks(progressing, now).stalledWeeks, 0)
  const flat = [
    { completedAt: midWeek(1), sets: lift(12) },
    { completedAt: midWeek(2), sets: lift(12) },
    { completedAt: midWeek(3), sets: lift(12) },
  ]
  assert.equal(trainingWeekStreaks(flat, now).stalledWeeks, 2)
})
