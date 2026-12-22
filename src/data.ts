export const places = [
  "Chromepet",
  "Tidel Park",
  "Tambaram",
  "Guindy",
  "T. Nagar",
  "Avadi",
  "Central",
]
export const modes = {
  ordinary: {
    label: "MTC Ordinary bus",
    short: "Ordinary bus",
    icon: "bus",
    color: "#FFC20E",
    code: "B1",
  },
  deluxe: {
    label: "MTC Deluxe bus",
    short: "Deluxe bus",
    icon: "bus",
    color: "#F59E0B",
    code: "B2",
  },
  metro: {
    label: "Metro",
    short: "Metro",
    icon: "metro",
    color: "#1565C0",
    code: "M",
  },
  train: {
    label: "Suburban train",
    short: "Suburban train",
    icon: "train",
    color: "#1B8A5A",
    code: "S",
  },
  share: {
    label: "Share auto",
    short: "Share auto",
    icon: "auto",
    color: "#0B5D5E",
    code: "SA",
  },
  auto: {
    label: "Auto",
    short: "Auto",
    icon: "auto",
    color: "#14202B",
    code: "A",
  },
} as const
export type ModeKey = keyof typeof modes
export interface Leg {
  mode: ModeKey
  fare: number
}
export type RouteOption = {
  id: number
  legs: Leg[]
  fare: number
  time: number
  transfers: number
  walk: number
  badge?: string
}
export const routes: RouteOption[] = [
  {
    id: 1,
    legs: [{ mode: "ordinary", fare: 15 }],
    fare: 15,
    time: 80,
    transfers: 0,
    walk: 4,
    badge: "Cheapest",
  },
  {
    id: 2,
    legs: [
      { mode: "train", fare: 10 },
      { mode: "ordinary", fare: 15 },
    ],
    fare: 25,
    time: 55,
    transfers: 1,
    walk: 9,
  },
  {
    id: 3,
    legs: [
      { mode: "metro", fare: 40 },
      { mode: "share", fare: 20 },
    ],
    fare: 60,
    time: 38,
    transfers: 1,
    walk: 3,
    badge: "Fastest",
  },
  {
    id: 4,
    legs: [
      { mode: "ordinary", fare: 15 },
      { mode: "train", fare: 40 },
      { mode: "share", fare: 20 },
    ],
    fare: 75,
    time: 70,
    transfers: 2,
    walk: 7,
  },
]
export const money = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`
export const monthlyCost = (fare: number, trips: number) => fare * trips
export const burden = (expense: number, income: number) =>
  income > 0 ? Math.round((expense / income) * 100) : null
export const burdenLevel = (n: number) =>
  n < 10 ? "green" : n <= 15 ? "yellow" : n <= 20 ? "orange" : "red"
export const burdenPosition = (n: number) =>
  Math.min(
    97,
    Math.max(
      3,
      n < 10 ? n * 2.5 : n <= 20 ? 25 + (n - 10) * 5 : 75 + (n - 20) * 2.5,
    ),
  )
export const burdenLabels = {
  green: "Low · <10%",
  yellow: "Moderate · 10–15%",
  orange: "Elevated · 15–20%",
  red: "High · >20%",
}
export type Ward = {
  id: number
  name: string
  burden: number
  spend: number
  reason: string
  factors: number[]
}
export const wards: Ward[] = [
  {
    id: 160,
    name: "Alandur",
    burden: 22.4,
    spend: 2480,
    reason: "High fares",
    factors: [34, 28, 22, 16],
  },
  {
    id: 195,
    name: "Okkiyam Thoraipakkam",
    burden: 21.8,
    spend: 2360,
    reason: "Many transfers",
    factors: [24, 26, 18, 32],
  },
  {
    id: 29,
    name: "Ambattur",
    burden: 20.9,
    spend: 2270,
    reason: "Long travel time",
    factors: [25, 36, 22, 17],
  },
  {
    id: 14,
    name: "Manali",
    burden: 20.1,
    spend: 2180,
    reason: "No metro access",
    factors: [20, 28, 34, 18],
  },
  {
    id: 184,
    name: "Perungudi",
    burden: 19.7,
    spend: 2120,
    reason: "High fares",
    factors: [33, 25, 24, 18],
  },
  {
    id: 198,
    name: "Sholinganallur",
    burden: 19.3,
    spend: 2080,
    reason: "Many transfers",
    factors: [24, 25, 21, 30],
  },
  {
    id: 21,
    name: "Madhavaram",
    burden: 18.9,
    spend: 2040,
    reason: "Long travel time",
    factors: [22, 35, 27, 16],
  },
  {
    id: 89,
    name: "Anna Nagar",
    burden: 18.2,
    spend: 1960,
    reason: "High fares",
    factors: [34, 28, 18, 20],
  },
  {
    id: 152,
    name: "Valasaravakkam",
    burden: 17.8,
    spend: 1920,
    reason: "No metro access",
    factors: [25, 22, 35, 18],
  },
  {
    id: 181,
    name: "Thiruvanmiyur",
    burden: 17.3,
    spend: 1860,
    reason: "Many transfers",
    factors: [28, 21, 19, 32],
  },
]
export const factorNames = [
  "High fares",
  "Long travel time",
  "No metro access",
  "Many transfers",
]
export const mapWards: Ward[] = [
  ...wards,
  ...Array.from({ length: 38 }, (_, i) => ({
    id: 50 + i,
    name: `Sample ward ${50 + i}`,
    burden: +(7.2 + (i % 13)).toFixed(1),
    spend: 980 + (i % 13) * 80,
    reason: wards[i % wards.length].reason,
    factors: wards[i % wards.length].factors,
  })),
]
export type Policy = {
  transfer: number
  cap: number
  ordinary: number
  frequency: number
  feeder: boolean
}
export const defaultPolicy: Policy = {
  transfer: 50,
  cap: 50,
  ordinary: 30,
  frequency: 20,
  feeder: true,
}
export function simulatePolicy(p: Policy) {
  const impacts = [
    { label: "transferDiscount" as const, value: (3 * p.transfer) / 50 },
    { label: "dailyCap" as const, value: (1.5 * (100 - p.cap)) / 50 },
    { label: "ordinaryConvert" as const, value: (1.2 * p.ordinary) / 30 },
    { label: "frequency" as const, value: (0.8 * p.frequency) / 20 },
    { label: "feeder" as const, value: p.feeder ? 0.5 : 0 },
  ].sort((a, b) => b.value - a.value)
  const reduction = Math.min(
    22,
    impacts.reduce((sum, i) => sum + i.value, 0),
  )
  const ratio = reduction / 7
  return {
    savings: Math.round(800 * ratio),
    expenseDecrease: Math.round(640 * ratio),
    expense: 3368 - Math.round(640 * ratio),
    decrease: Math.round(19 * ratio),
    people: Math.round(184000 * ratio),
    after: +(22 - reduction).toFixed(1),
    reduction,
    impacts,
  }
}
export type SimulationResult = ReturnType<typeof simulatePolicy>
export const modeKeys = Object.keys(modes) as ModeKey[]
export type Preference = "cheapest" | "fastest" | "fewest" | "walking"
export function sortRoutes(options: RouteOption[], preferences: Preference[]) {
  const preference = preferences.at(-1) ?? "cheapest"
  return [...options].sort((a, b) =>
    preference === "fastest"
      ? a.time - b.time
      : preference === "fewest"
        ? a.transfers - b.transfers || a.fare - b.fare
        : preference === "walking"
          ? a.walk - b.walk
          : a.fare - b.fare,
  )
}
export const factorKeys = [
  "highFares",
  "longTime",
  "noMetro",
  "manyTransfers",
] as const
export const reasonKeys: Record<string, typeof factorKeys[number]> = {
  "High fares": "highFares",
  "Long travel time": "longTime",
  "No metro access": "noMetro",
  "Many transfers": "manyTransfers",
}
export function adjustedWard(
  w: Ward,
  income: string,
  selectedModes: ModeKey[],
): Ward {
  const incomeChange =
    income === "Low"
      ? 2 + (w.id % 3) * 0.7
      : income === "Lower-middle"
        ? 0.5
        : income === "Middle"
          ? -4 - (w.id % 4) * 0.4
          : 0
  const modeChange =
    selectedModes.length === 6
      ? 0
      : selectedModes.reduce(
          (sum, m) =>
            sum +
            {
              ordinary: -1.1,
              deluxe: 1.5,
              metro: 1.2,
              train: -1.3,
              share: 2,
              auto: 3,
            }[m] *
              (0.7 + (w.id % 5) * 0.12),
          0,
        ) / Math.max(1, selectedModes.length)
  return {
    ...w,
    burden: +Math.max(2, w.burden + incomeChange + modeChange).toFixed(1),
  }
}
export function remainingJourney(location: string, destination: string) {
  if (location === destination) return { fare: 0, time: 0 }
  const values: Record<string, [number, number]> = {
    Chromepet: [25, 50],
    Tambaram: [25, 55],
    Guindy: [15, 28],
    "Tidel Park": [25, 45],
    "T. Nagar": [15, 30],
    Avadi: [35, 85],
    Central: [20, 40],
  }
  const [fare, time] = values[location] ?? [15, 28]
  return { fare, time }
}
export function nearbyFor(location: string) {
  const offset = places.indexOf(location)
  return [
    {
      id: 0,
      type: "busStop" as const,
      mode: "ordinary" as ModeKey,
      distance: 150 + Math.max(0, offset - 3) * 30,
      minutes: 2,
      headway: "8–12",
      connection: "21G · 54 · 570",
      stepFree: false,
    },
    {
      id: 1,
      type: "metroStation" as const,
      mode: "metro" as ModeKey,
      distance: 220 + Math.max(0, 3 - offset) * 35,
      minutes: 3,
      headway: "7–10",
      connection: "metro" as const,
      stepFree: true,
    },
    {
      id: 2,
      type: "suburbanStation" as const,
      mode: "train" as ModeKey,
      distance: 300 + Math.abs(offset - 3) * 25,
      minutes: 4,
      headway: "15–20",
      connection: "train" as const,
      stepFree: false,
    },
  ].sort((a, b) => a.distance - b.distance)
}
export function alternativesFor(location: string): RouteOption[] {
  const extra =
    location === "Guindy" ? 0 : Math.abs(places.indexOf(location) - 3)
  return [
    {
      id: 1,
      legs: [{ mode: "ordinary", fare: 15 + extra }],
      fare: 15 + extra,
      time: 40 + extra * 4,
      transfers: 0,
      walk: 3,
    },
    {
      id: 2,
      legs: [{ mode: "train", fare: 10 + extra }],
      fare: 10 + extra,
      time: 30 + extra * 3,
      transfers: 1,
      walk: 8,
      badge: "Cheapest",
    },
    {
      id: 3,
      legs: [
        { mode: "metro", fare: 25 + extra },
        { mode: "share", fare: 10 },
      ],
      fare: 35 + extra,
      time: 25 + extra * 3,
      transfers: 1,
      walk: 2,
      badge: "Fastest",
    },
  ]
}
