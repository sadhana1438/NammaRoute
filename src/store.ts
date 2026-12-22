import { create } from "zustand"
import {
  defaultPolicy,
  type Policy,
  type Preference,
  type SimulationResult,
  type ModeKey,
} from "./data.ts"
import type { TranslationKey } from "./i18n"
import type { TravellerProfile } from "./api"

export interface PlanInputs {
  from: string
  to: string
  fromCoords?: [number, number]
  toCoords?: [number, number]
  budget: number
  income: string
  trips: number
  preferences: Preference[]
}

const getStoredTraveller = (): TravellerProfile => {
  try {
    const raw = localStorage.getItem("nammaroute_traveller")
    if (raw) return JSON.parse(raw)
  } catch {}
  return { gender: "male", busType: "paid" }
}

interface Store {
  theme: "light" | "dark"
  setTheme: (theme: "light" | "dark") => void
  language: "en" | "ta"
  setLanguage: (v: "en" | "ta") => void
  plan: PlanInputs
  patchPlan: (p: Partial<PlanInputs>) => void
  traveller: TravellerProfile
  setTraveller: (p: TravellerProfile) => void
  selectedRoute: number | null
  selectRoute: (id: number) => void
  currentLocation: string
  setLocation: (location: string) => void
  originalFrom: string
  originalTo: string
  destination: string
  setDestination: (to: string) => void
  appliedRoute: number
  applyPlan: () => void
  selectedWard: number
  setWard: (id: number) => void
  wardOpen: boolean
  setWardOpen: (v: boolean) => void
  policy: Policy
  patchPolicy: (p: Partial<Policy>) => void
  simulation: SimulationResult | null
  appliedPolicy: Policy | null
  setSimulation: (result: SimulationResult) => void
  resetPolicy: () => void
  incomeFilter: string
  wardFilter: string
  modeFilter: ModeKey[]
  setFilters: (
    p: Partial<Pick<Store, "incomeFilter" | "wardFilter" | "modeFilter">>,
  ) => void
  chatOpen: boolean
  setChatOpen: (v: boolean) => void
  mapHighlight: boolean
  setMapHighlight: (v: boolean) => void
  toast: TranslationKey | null
  notify: (key: TranslationKey) => void
  dismissToast: () => void
}

export const useAppStore = create<Store>((set, get) => ({
  theme: "light",
  setTheme: (theme) => set({ theme }),
  language: "en",
  setLanguage: (language) => set({ language }),
  plan: {
    from: "Chromepet",
    to: "Tidel Park",
    budget: 50,
    income: "13500",
    trips: 44,
    preferences: ["cheapest"],
  },
  patchPlan: (p) => set((s) => ({ plan: { ...s.plan, ...p } })),
  traveller: getStoredTraveller(),
  setTraveller: (traveller) => {
    try {
      localStorage.setItem("nammaroute_traveller", JSON.stringify(traveller))
    } catch {}
    set({ traveller })
  },
  selectedRoute: null,
  selectRoute: (selectedRoute) => set({ selectedRoute }),
  currentLocation: "Guindy",
  setLocation: (currentLocation) =>
    set({ currentLocation, toast: "locationUpdated" }),
  originalFrom: "Tambaram",
  originalTo: "T. Nagar",
  destination: "T. Nagar",
  appliedRoute: 2,
  setDestination: (destination) =>
    set({ destination, toast: "destinationChanged" }),
  applyPlan: () => {
    const { plan, selectedRoute } = get()
    set({
      appliedRoute: selectedRoute ?? 2,
      selectedRoute: selectedRoute ?? 2,
      originalFrom: plan.from,
      originalTo: plan.to,
      destination: plan.to,
      currentLocation: "Guindy",
      toast: "planApplied",
    })
  },
  selectedWard: 160,
  setWard: (selectedWard) => set({ selectedWard, wardOpen: true }),
  wardOpen: false,
  setWardOpen: (wardOpen) => set({ wardOpen }),
  policy: { ...defaultPolicy },
  patchPolicy: (p) => set((s) => ({ policy: { ...s.policy, ...p } })),
  simulation: null,
  appliedPolicy: null,
  setSimulation: (simulation) =>
    set((s) => ({ simulation, appliedPolicy: { ...s.policy } })),
  resetPolicy: () =>
    set({
      policy: { ...defaultPolicy },
      simulation: null,
      appliedPolicy: null,
    }),
  incomeFilter: "All",
  wardFilter: "",
  modeFilter: ["ordinary", "deluxe", "metro", "train", "share", "auto"],
  setFilters: (p) => set(p),
  chatOpen: false,
  setChatOpen: (chatOpen) => set({ chatOpen }),
  mapHighlight: false,
  setMapHighlight: (mapHighlight) => set({ mapHighlight }),
  toast: null,
  notify: (toast) => set({ toast }),
  dismissToast: () => set({ toast: null }),
}))
