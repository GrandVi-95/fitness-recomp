import { test } from "node:test"
import assert from "node:assert/strict"
import { parseMacrosText, atwaterMismatch } from "@/lib/macroParser"

test("structured line: basic fields", () => {
  const [m] = parseMacrosText(
    "MACROS: name=אורז עם בשר צמחי, kcal=520, protein=38, carbs=55, fat=14, sugar=6, fiber=8, satfat=2",
  )
  assert.equal(m.name, "אורז עם בשר צמחי")
  assert.deepEqual(
    [m.calories, m.protein, m.carbs, m.fat, m.sugar, m.fiber, m.saturatedFat],
    [520, 38, 55, 14, 6, 8, 2],
  )
})

test("structured line: thousands separator and decimal comma", () => {
  const [m] = parseMacrosText("MACROS: name=Big meal, kcal=1,250, protein=80, carbs=120, fat=12,5")
  assert.equal(m.calories, 1250)
  assert.equal(m.fat, 12.5)
  assert.equal(m.protein, 80)
  assert.equal(m.carbs, 120)
})

test("structured line: name containing commas is kept whole", () => {
  const [m] = parseMacrosText("MACROS: name=עוף, אורז וסלט, kcal=600, protein=45")
  assert.equal(m.name, "עוף, אורז וסלט")
  assert.equal(m.calories, 600)
  assert.equal(m.protein, 45)
})

test("structured: several lines → several meals", () => {
  const meals = parseMacrosText("MACROS: name=A, kcal=300, protein=20\nMACROS: name=B, kcal=400, protein=30")
  assert.equal(meals.length, 2)
  assert.equal(meals[1].name, "B")
})

test("free text English with thousands separator", () => {
  const [m] = parseMacrosText("**Chicken bowl**\nCalories: 1,250 kcal\nProtein: 90g\nCarbs: 130g\nFat: 40g")
  assert.equal(m.calories, 1250)
  assert.equal(m.protein, 90)
  assert.equal(m.name, "Chicken bowl")
})

test("free text Hebrew with decimal comma", () => {
  const [m] = parseMacrosText("קלוריות: 520\nחלבון: 35 גרם\nפחמימות: 50 גרם\nשומן: 12,5 גרם")
  assert.equal(m.calories, 520)
  assert.equal(m.protein, 35)
  assert.equal(m.carbs, 50)
  assert.equal(m.fat, 12.5)
})

test("free text: range → midpoint, total line wins", () => {
  const [m] = parseMacrosText("Protein: 10g\nTotal protein: 30–35 g\nProtein: 5g\nCalories: 400")
  assert.equal(m.protein, 32.5)
})

test("label line: total fat and saturated fat on one line", () => {
  const [m] = parseMacrosText("Calories 300\nTotal Fat 12g Saturated Fat 4g")
  assert.equal(m.fat, 12)
  assert.equal(m.saturatedFat, 4)
})

test("label line: kJ is ignored in favour of kcal", () => {
  const [m] = parseMacrosText("Energy 2180 kJ / 520 kcal\nProtein 30g")
  assert.equal(m.calories, 520)
})

test("number-before-label is not misread", () => {
  const [m] = parseMacrosText("480 calories, 32g protein")
  assert.equal(m.calories, 480)
  assert.equal(m.protein, 32)
})

test("nothing found → empty array", () => {
  assert.deepEqual(parseMacrosText("hello world"), [])
})

test("atwaterMismatch", () => {
  assert.equal(atwaterMismatch({ calories: 500, protein: 40, carbs: 50, fat: 15 }), null)
  assert.equal(atwaterMismatch({ calories: 1000, protein: 40, carbs: 50, fat: 15 }), 495)
})
