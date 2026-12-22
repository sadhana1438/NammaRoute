import type { ModeKey, RouteOption, Ward, Policy } from "./data"

export const fixturePlaces = [
  "Chromepet",
  "Tidel Park",
  "Tambaram",
  "Guindy",
  "T. Nagar",
  "Avadi",
  "Central",
]

export const fixtureRoutes: RouteOption[] = [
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

export const fixtureWards: Ward[] = [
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

