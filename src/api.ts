/**
 * NammaRoute Typed API Client.
 * Connects the frontend to the FastAPI backend at /api.
 */

import type {
  ModeKey,
  Policy,
  Preference,
  RouteOption,
  SimulationResult,
  Ward,
} from "./data"

const API_BASE = "/api"

export interface ApiMeta {
  sample: boolean
  estimates: boolean
  sources: string[]
  verified: boolean
  disclaimer: string
}

export interface TravellerProfile {
  gender: "male" | "female"
  busType: "free" | "paid"
}

export interface PlaceSearchResult {
  name: string
  type: string
  lat: number
  lng: number
  source: string
}

export interface PlanParams {
  from: string | { name: string; lat: number; lng: number }
  to: string | { name: string; lat: number; lng: number }
  budget?: number
  income?: string
  trips?: number
  preferences?: Preference[]
  traveller?: TravellerProfile
}

export interface PlanApiResponse {
  options: RouteOption[]
  withinBudget: Record<string, boolean>
  burden: {
    usual: { monthly: number; pct: number | null }
    byOption: Record<string, number | null>
  }
  savings: {
    optionId: number
    perMonth: number
  }
  timeline: Record<
    string,
    Array<{
      instruction: string
      mode: string
      time: number
      fare: number
    }>
  >
  meta: ApiMeta
}

export interface HomeStatsApiResponse {
  avgBurden: number
  zonesAnalysed: number
  possibleMonthlySaving: number
  meta: ApiMeta
}

export interface WardsApiResponse {
  wards: Ward[]
  top10: Ward[]
  legend: {
    green: number
    yellow: number
    orange: number
    red: number
  }
  meta: ApiMeta
}

export interface RemainingApiResponse {
  fare: number
  time: number
  meta: ApiMeta
}

export interface NearbyStop {
  id: number
  type: "busStop" | "metroStation" | "suburbanStation"
  mode: ModeKey
  distance: number
  minutes: number
  headway: string
  connection: string
  stepFree: boolean
  name: string
  lat?: number
  lon?: number
}

export interface RouteGeometrySegment {
  mode: string
  label: string | null
  source: string
  positions: Array<[number, number]>
}

export interface RouteGeometryResponse {
  segments: RouteGeometrySegment[]
  meta: ApiMeta
}

export interface ChatApiResponse {
  text: string
  card?: "route" | "ward"
  routeCard?: {
    legs: Array<{ mode: ModeKey; fare: number }>
    fare: number
    time: number
    transfers: number
  }
  wardCard?: Ward
  showOnMap?: boolean
  quickReplies: string[]
  meta: ApiMeta
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    ...options,
  })
  if (!res.ok) {
    throw new Error(`API Error ${res.status}: ${res.statusText}`)
  }
  return res.json()
}

export const api = {
  // Config
  getConfig: () => request<any>("/config"),

  // Home Stats
  getHomeStats: () => request<HomeStatsApiResponse>("/stats/home"),

  // Plan Routes
  planRoutes: (params: PlanParams) =>
    request<PlanApiResponse>("/routes/plan", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  // Wards & Zones with scenario parameters
  getWards: (options?: {
    income?: string
    modes?: ModeKey[]
    q?: string
    trips?: number
    incomeMultiplier?: number
    womenShare?: number
    thresholds?: string
    autoFareMultiplier?: number
    minBurden?: number
    maxBurden?: number
  }) => {
    const search = new URLSearchParams()
    if (options?.income) search.set("income", options.income)
    if (options?.modes && options.modes.length) search.set("modes", options.modes.join(","))
    if (options?.q) search.set("q", options.q)
    if (options?.trips) search.set("trips", String(options.trips))
    if (options?.incomeMultiplier) search.set("incomeMultiplier", String(options.incomeMultiplier))
    if (options?.womenShare !== undefined) search.set("womenShare", String(options.womenShare))
    if (options?.thresholds) search.set("thresholds", options.thresholds)
    if (options?.autoFareMultiplier) search.set("autoFareMultiplier", String(options.autoFareMultiplier))
    if (options?.minBurden !== undefined) search.set("minBurden", String(options.minBurden))
    if (options?.maxBurden !== undefined) search.set("maxBurden", String(options.maxBurden))
    return request<WardsApiResponse>(`/wards?${search.toString()}`)
  },

  getWardById: (id: number) => request<Ward>(`/wards/${id}`),

  getMapZonesGeoJson: () => request<any>("/map/zones"),

  getMapTransitGeoJson: () => request<any>("/map/transit"),

  getRouteGeometry: (
    fromLat: number,
    fromLng: number,
    toLat: number,
    toLng: number,
    modes: string[],
  ) =>
    request<RouteGeometryResponse>(
      `/map/route-geometry?from_lat=${encodeURIComponent(String(fromLat))}&from_lng=${encodeURIComponent(String(fromLng))}&to_lat=${encodeURIComponent(String(toLat))}&to_lng=${encodeURIComponent(String(toLng))}&modes=${encodeURIComponent(modes.join(","))}`,
    ),

  // Place Search & Geocoding
  searchPlaces: (q: string) =>
    request<PlaceSearchResult[]>(`/places/search?q=${encodeURIComponent(q)}`),

  reverseGeocode: (lat: number, lng: number) =>
    request<PlaceSearchResult>(`/places/reverse?lat=${lat}&lng=${lng}`),

  // Policy Simulator
  simulatePolicy: (policy: Policy) =>
    request<SimulationResult>("/policy/simulate", {
      method: "POST",
      body: JSON.stringify(policy),
    }),

  // Journey
  getRemaining: (location: string, destination: string) =>
    request<RemainingApiResponse>(
      `/journey/remaining?location=${encodeURIComponent(
        location,
      )}&destination=${encodeURIComponent(destination)}`,
    ),

  getNearby: (location: string) =>
    request<NearbyStop[]>(
      `/journey/nearby?location=${encodeURIComponent(location)}`,
    ),

  getAlternatives: (location: string, destination?: string) =>
    request<RouteOption[]>(
      `/journey/alternatives?location=${encodeURIComponent(location)}${
        destination ? `&destination=${encodeURIComponent(destination)}` : ""
      }`,
    ),

  applyJourney: (from: string, to: string, routeId: number) =>
    request<any>("/journey/apply", {
      method: "POST",
      body: JSON.stringify({ from, to, routeId }),
    }),

  // Chat
  sendMessage: (payload: {
    session_id?: string
    message: string
    language?: "en" | "ta"
    context?: any
  }) =>
    request<ChatApiResponse>("/chat", {
      method: "POST",
      body: JSON.stringify({
        session_id: payload.session_id ?? "default_session",
        message: payload.message,
        language: payload.language ?? "en",
        context: payload.context,
      }),
    }),

  // Grievances
  submitGrievance: (g: { category: string; text: string; location?: string }) =>
    request<any>("/grievances", {
      method: "POST",
      body: JSON.stringify(g),
    }),

  getGrievanceStats: () => request<any>("/grievances/stats"),

  // Health
  getHealth: () => request<any>("/health"),
  getAssumptions: () => request<any>("/assumptions"),
}

