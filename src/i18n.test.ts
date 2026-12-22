import assert from "node:assert/strict"
import test from "node:test"
import { en, ta, translate, type TranslationKey } from "./i18n.ts"
import { useAppStore } from "./store.ts"
import { defaultPolicy, simulatePolicy } from "./data.ts"

test("every English UI message has a complete Tamil dictionary entry", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ta).sort())
  for (const key of Object.keys(en) as TranslationKey[]) {
    assert.ok(ta[key].trim(), key)
    assert.match(ta[key], /[\u0B80-\u0BFF]/, `${key} must have Tamil text`)
    assert.deepEqual(
      [...en[key].matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort(),
      [...ta[key].matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort(),
      `Interpolation: ${key}`,
    )
  }
})
test("translation interpolation updates quantities without leftover placeholders", () => {
  assert.equal(translate("en", "option", { n: 2 }), "Option 2")
  assert.equal(translate("ta", "option", { n: 2 }), "வழி 2")
  assert.ok(!translate("ta", "savingTitle", { cost: "₹800" }).includes("{"))
  assert.equal(
    translate("en", "estimateTip"),
    "Based on sample passenger data and fare rules, not official statistics.",
  )
})
test("the shared store retains route selection and language across screens", () => {
  const s = useAppStore.getState()
  s.patchPlan({ from: "Chromepet", to: "Tidel Park", trips: 60 })
  s.selectRoute(2)
  s.setLanguage("ta")
  s.applyPlan()
  assert.equal(useAppStore.getState().appliedRoute, 2)
  assert.equal(useAppStore.getState().originalFrom, "Chromepet")
  assert.equal(useAppStore.getState().originalTo, "Tidel Park")
  assert.equal(useAppStore.getState().plan.trips, 60)
  assert.equal(useAppStore.getState().language, "ta")
})
test("simulation inputs, results, selected ward and location share a single store", () => {
  const s = useAppStore.getState()
  s.setLocation("Avadi")
  s.setWard(195)
  s.patchPolicy({ transfer: 75 })
  s.setSimulation(simulatePolicy(useAppStore.getState().policy))
  assert.equal(useAppStore.getState().currentLocation, "Avadi")
  assert.equal(useAppStore.getState().selectedWard, 195)
  assert.equal(useAppStore.getState().appliedPolicy?.transfer, 75)
  assert.ok(useAppStore.getState().simulation!.savings > 800)
  s.resetPolicy()
  assert.deepEqual(useAppStore.getState().policy, defaultPolicy)
  assert.equal(useAppStore.getState().simulation, null)
  assert.equal(useAppStore.getState().appliedPolicy, null)
})
test("theme changes are independent of language and journey inputs", () => {
  const before = useAppStore.getState()
  before.setTheme("dark")
  assert.equal(useAppStore.getState().theme, "dark")
  assert.equal(useAppStore.getState().language, before.language)
  assert.deepEqual(useAppStore.getState().plan, before.plan)
  useAppStore.getState().setTheme("light")
  assert.equal(useAppStore.getState().theme, "light")
})
