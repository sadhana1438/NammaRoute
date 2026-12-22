import assert from "node:assert/strict"
import test from "node:test"
import {
  burden,
  burdenLevel,
  burdenPosition,
  alternativesFor,
  nearbyFor,
  remainingJourney,
  sortRoutes,
  adjustedWard,
  defaultPolicy,
  modes,
  modeKeys,
  monthlyCost,
  routes,
  simulatePolicy,
  wards,
} from "./data.ts"

test("the four route fares equal the sum of their legs", () => {
  for (const route of routes) {
    assert.equal(
      route.legs.reduce((sum, leg) => sum + leg.fare, 0),
      route.fare,
    )
  }
})

test("sample monthly fares use fare multiplied by passenger trip count", () => {
  assert.deepEqual(
    routes.map((route) => monthlyCost(route.fare, 44)),
    [660, 1100, 2640, 3300],
  )
  assert.equal(monthlyCost(25, 60), 1500)
})

test("cost burden responds to income, with no result when income is omitted", () => {
  assert.equal(burden(1900, 13500), 14)
  assert.equal(burden(1100, 13500), 8)
  assert.equal(burden(1100, 10000), 11)
  assert.equal(burden(1100, 0), null)
})

test("burden scale has consistent boundaries", () => {
  assert.equal(burdenLevel(9.9), "green")
  assert.equal(burdenLevel(10), "yellow")
  assert.equal(burdenLevel(15), "yellow")
  assert.equal(burdenLevel(20), "orange")
  assert.equal(burdenLevel(20.1), "red")
  assert.equal(burdenPosition(8), 20)
  assert.equal(burdenPosition(14), 45)
  assert.equal(burdenPosition(18), 65)
  assert.equal(burdenPosition(24), 85)
})

test("default policy yields the specified sample outcomes", () => {
  const result = simulatePolicy(defaultPolicy)
  assert.equal(result.savings, 800)
  assert.equal(result.expenseDecrease, 640)
  assert.equal(result.expense, 2728)
  assert.equal(result.decrease, 19)
  assert.equal(result.people, 184000)
  assert.equal(result.after, 15)
  assert.equal(result.impacts[0].label, "transferDiscount")
  assert.deepEqual(
    result.impacts.map((i) => +i.value.toFixed(1)),
    [3, 1.5, 1.2, 0.8, 0.5],
  )
})

test("policy reductions scale linearly and remain bounded", () => {
  const doubled = simulatePolicy({
    transfer: 100,
    cap: 0,
    ordinary: 60,
    frequency: 40,
    feeder: false,
  })
  assert.equal(doubled.reduction, 13)
  assert.equal(doubled.after, 9)
  assert.equal(doubled.savings, Math.round((800 * 13) / 7))
  const maximum = simulatePolicy({
    transfer: 100,
    cap: 0,
    ordinary: 100,
    frequency: 100,
    feeder: true,
  })
  assert.ok(maximum.after >= 0)
})

test("preferences sort results without changing the source data", () => {
  assert.equal(sortRoutes(routes, ["cheapest", "fastest"])[0].id, 3)
  assert.equal(sortRoutes(routes, ["walking"])[0].id, 3)
  assert.equal(sortRoutes(routes, ["fewest"])[0].id, 1)
  assert.equal(routes[0].id, 1)
})

test("location changes recompute remaining journey, nearby connections and alternatives", () => {
  assert.deepEqual(remainingJourney("Guindy", "T. Nagar"), {
    fare: 15,
    time: 28,
  })
  assert.deepEqual(remainingJourney("Guindy", "Guindy"), { fare: 0, time: 0 })
  assert.notDeepEqual(nearbyFor("Guindy"), nearbyFor("Avadi"))
  assert.notEqual(
    alternativesFor("Guindy")[0].fare,
    alternativesFor("Avadi")[0].fare,
  )
  assert.deepEqual(
    nearbyFor("Guindy").map((s) => s.distance),
    [150, 220, 300],
  )
})

test("income and mode filters affect the sample ward burden", () => {
  const all = modeKeys
  assert.equal(adjustedWard(wards[0], "All", all).burden, 22.4)
  assert.ok(adjustedWard(wards[0], "Low", all).burden > 22.4)
  assert.ok(adjustedWard(wards[0], "All", ["ordinary"]).burden < 22.4)
})

test("every exposed policy lever changes the underlying result", () => {
  const baseline = simulatePolicy(defaultPolicy)
  for (const policy of [
    { ...defaultPolicy, transfer: 0 },
    { ...defaultPolicy, cap: 100 },
    { ...defaultPolicy, ordinary: 0 },
    { ...defaultPolicy, frequency: 0 },
    { ...defaultPolicy, feeder: false },
  ])
    assert.ok(simulatePolicy(policy).savings < baseline.savings)
  const noPolicy = simulatePolicy({
    transfer: 0,
    cap: 100,
    ordinary: 0,
    frequency: 0,
    feeder: false,
  })
  assert.equal(noPolicy.savings, 0)
  assert.equal(noPolicy.after, 22)
})

test("mode colours are fixed and all ten wards have labelled data", () => {
  assert.equal(Object.keys(modes).length, 6)
  assert.deepEqual(
    Object.values(modes).map((mode) => mode.color),
    ["#FFC20E", "#F59E0B", "#1565C0", "#1B8A5A", "#0B5D5E", "#14202B"],
  )
  assert.equal(new Set(Object.values(modes).map((mode) => mode.color)).size, 6)
  assert.equal(wards.length, 10)
  for (const ward of wards)
    assert.equal(
      ward.factors.reduce((sum, n) => sum + n, 0),
      100,
    )
})
