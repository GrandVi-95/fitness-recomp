import { test } from "node:test"
import assert from "node:assert/strict"
import { computeProgression, inferLoadStep, resolveLoadStep } from "@/lib/training"

const set = (weightKg: number, reps: number) => ({ weightKg, reps, rpe: null, durationSecs: null })
const threeAt = (w: number, r: number) => [set(w, r), set(w, r), set(w, r)]

test("inferLoadStep learns the machine step from logged weights", () => {
  assert.equal(inferLoadStep([40, 45, 50]), 5)
  assert.equal(inferLoadStep([4.5, 9, 13.5]), 4.5)
  assert.equal(inferLoadStep([7, 12, 17, 22]), 5) // offset grid
  assert.equal(inferLoadStep([40, 50, 55]), 5)
  assert.equal(inferLoadStep([20, 27, 34]), 7)
})

test("inferLoadStep needs enough consistent history", () => {
  assert.equal(inferLoadStep([]), null)
  assert.equal(inferLoadStep([40, 45]), null)
  assert.equal(inferLoadStep([0, 0, 40, 45]), null) // zeros ignored → 2 weights
})

test("resolveLoadStep priority: manual > learned > default", () => {
  assert.deepEqual(resolveLoadStep({ manualStepKg: 7, loggedWeights: [40, 45, 50], equipment: "machine" }), { stepKg: 7, source: "manual" })
  assert.deepEqual(resolveLoadStep({ loggedWeights: [4.5, 9, 13.5], equipment: "machine" }), { stepKg: 4.5, source: "learned" })
  assert.deepEqual(resolveLoadStep({ loggedWeights: [40], equipment: "machine" }), { stepKg: 5, source: "default" })
})

test("suggestion lands on a weight the machine has (anchored on current weight)", () => {
  const p = computeProgression({
    targetReps: "8-12", equipment: "machine", trackingType: "weight_reps", targetSets: 3,
    sets: threeAt(42, 12), loggedWeights: [32, 37, 42], // 5 kg grid offset by 2
  })
  assert.ok(p?.ready)
  assert.equal(p?.suggestedWeightKg, 47)
  assert.equal(p?.stepSource, "learned")
})

test("manual step overrides learned", () => {
  const p = computeProgression({
    targetReps: "8-12", equipment: "machine", trackingType: "weight_reps", targetSets: 3,
    sets: threeAt(90, 12), loggedWeights: [80, 85, 90], manualStepKg: 4.5,
  })
  assert.equal(p?.suggestedWeightKg, 94.5)
  assert.equal(p?.stepKg, 4.5)
})

test("big jump → add reps first, then go up", () => {
  // 20 → 27 kg is a 35% jump: build to top+2 reps before jumping
  const base = { targetReps: "8-12", equipment: "machine", trackingType: "weight_reps", targetSets: 3, manualStepKg: 7 }
  const first = computeProgression({ ...base, sets: threeAt(20, 12) })
  assert.equal(first?.ready, false)
  assert.equal(first?.suggestedWeightKg, 20)
  assert.equal(first?.suggestedReps, 13)

  const second = computeProgression({ ...base, sets: threeAt(20, 13) })
  assert.equal(second?.suggestedReps, 14)

  const third = computeProgression({ ...base, sets: threeAt(20, 14) })
  assert.equal(third?.ready, true)
  assert.equal(third?.suggestedWeightKg, 27)
  assert.equal(third?.suggestedReps, 8)
})

test("small jump goes straight up", () => {
  const p = computeProgression({
    targetReps: "8-12", equipment: "machine", trackingType: "weight_reps", targetSets: 3,
    sets: threeAt(60, 12), manualStepKg: 5,
  })
  assert.equal(p?.ready, true)
  assert.equal(p?.suggestedWeightKg, 65)
})
