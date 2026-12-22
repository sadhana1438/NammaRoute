import React, { useEffect, useState, useMemo } from "react"
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  Circle,
  CircleMarker,
  GeoJSON,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet"
import L from "leaflet"
import { modes, burdenLevel, type RouteOption, type Ward } from "../data"
import { api, type RouteGeometrySegment } from "../api"
import { useI18n } from "../i18n"
import { useAppStore } from "../store"

type BasemapKey = "streets" | "light"

const BASEMAPS: Record<BasemapKey, { url: string; attribution: string; label: string }> = {
  streets: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    label: "Streets",
  },
  light: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution:
      "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, USGS",
    label: "Light",
  },
}

const createIcon = (color: string, label?: string, active = false) => {
  try {
    const size = active ? 30 : 26
    return L.divIcon({
      className: "custom-div-icon",
      html: `<div style="background-color:${color};width:${size}px;height:${size}px;border-radius:50%;border:2.5px solid white;box-shadow:${
        active ? "0 0 0 3px rgba(11,93,94,0.45)," : ""
      }0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:white;line-height:1;">${
        label ?? ""
      }</div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    })
  } catch {
    return undefined as any
  }
}

class MapErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch(err: any) {
    console.warn("Leaflet map note:", err)
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function FallbackSvgMap({
  fromName = "Origin",
  toName = "Destination",
}: {
  fromName?: string
  toName?: string
}) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-[#FFF9EE] p-4 relative overflow-hidden rounded-xl">
      <svg className="w-full h-full max-h-56" viewBox="0 0 320 180" fill="none">
        <path
          d="M 40 130 C 120 130, 180 50, 270 50"
          stroke="#0B5D5E"
          strokeWidth="4"
          strokeDasharray="6 4"
          fill="none"
        />
        <circle cx="40" cy="130" r="9" fill="#0B5D5E" />
        <circle cx="40" cy="130" r="4" fill="white" />
        <text x="40" y="155" fontSize="11" fontWeight="bold" fill="#14202B" textAnchor="middle">
          {fromName}
        </text>
        <circle cx="270" cy="50" r="9" fill="#D64545" />
        <circle cx="270" cy="50" r="4" fill="white" />
        <text x="270" y="75" fontSize="11" fontWeight="bold" fill="#14202B" textAnchor="middle">
          {toName}
        </text>
      </svg>
    </div>
  )
}

function BoundsFitter({
  bounds,
  maxZoom = 15,
}: {
  bounds?: L.LatLngBoundsExpression | null
  maxZoom?: number
}) {
  const map = useMap()
  const key = JSON.stringify(bounds ?? null)
  useEffect(() => {
    if (!bounds) return
    const timer = setTimeout(() => {
      try {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom })
      } catch {}
    }, 60)
    return () => clearTimeout(timer)
  }, [key, maxZoom, map])
  return null
}

function MapSizeInvalidator() {
  const map = useMap()
  useEffect(() => {
    const timers = [50, 250, 600].map((ms) =>
      setTimeout(() => {
        try {
          map.invalidateSize()
        } catch {}
      }, ms),
    )
    const onResize = () => {
      try {
        map.invalidateSize()
      } catch {}
    }
    window.addEventListener("resize", onResize)
    return () => {
      timers.forEach(clearTimeout)
      window.removeEventListener("resize", onResize)
    }
  }, [map])
  return null
}

// Module-level cache so transit GeoJSON is fetched only once per session
let cachedTransitGeoJson: any = null
let transitPromise: Promise<any> | null = null
function loadTransitGeoJson(): Promise<any> {
  if (cachedTransitGeoJson) return Promise.resolve(cachedTransitGeoJson)
  if (!transitPromise) {
    transitPromise = api
      .getMapTransitGeoJson()
      .then((data) => {
        cachedTransitGeoJson = data
        return data
      })
      .catch(() => null)
  }
  return transitPromise
}

export interface NammaMapProps {
  mode: "plan" | "journey" | "planner"
  route?: RouteOption
  fromCoords?: [number, number] // [lon, lat]
  toCoords?: [number, number]
  fromLabel?: string
  toLabel?: string
  currentLocationCoords?: [number, number]
  currentLocationLabel?: string
  highlightedPin?: number | null
  nearbyStops?: Array<{
    id: number
    name: string
    lat?: number
    lon?: number
    lng?: number
    mode: string
    distance: number
  }>
  zonesGeoJson?: any
  wardsList?: Ward[]
  beforeAfterMode?: "before" | "after"
  simulatedBurdens?: Record<number, number>
  className?: string
}

function NammaMapInner({
  mode,
  route,
  fromCoords,
  toCoords,
  fromLabel = "Origin",
  toLabel = "Destination",
  currentLocationCoords,
  currentLocationLabel = "Current location",
  highlightedPin = null,
  nearbyStops,
  zonesGeoJson,
  wardsList,
  beforeAfterMode = "before",
  simulatedBurdens,
  className = "h-full w-full min-h-[340px]",
}: NammaMapProps) {
  const { t } = useI18n()
  const setWard = useAppStore((s) => s.setWard)
  const selectedWard = useAppStore((s) => s.selectedWard)

  const [basemap, setBasemap] = useState<BasemapKey>("streets")
  const [tileError, setTileError] = useState(false)
  const [allTilesFailed, setAllTilesFailed] = useState(false)
  const [showTransit, setShowTransit] = useState(mode !== "planner")
  const [transitGeoJson, setTransitGeoJson] = useState<any>(cachedTransitGeoJson)
  const [routeSegments, setRouteSegments] = useState<RouteGeometrySegment[]>([])

  // Fetch real Metro + Suburban Rail network overlay once
  useEffect(() => {
    let active = true
    loadTransitGeoJson().then((data) => {
      if (active && data) setTransitGeoJson(data)
    })
    return () => {
      active = false
    }
  }, [])

  // Fetch real shapefile-snapped route geometry in Plan mode
  const legModesKey = useMemo(
    () => (Array.isArray(route?.legs) ? route!.legs.map((l) => l.mode).join(",") : ""),
    [route],
  )
  useEffect(() => {
    if (mode !== "plan" || !fromCoords || !toCoords || !legModesKey) {
      setRouteSegments([])
      return
    }
    let active = true
    api
      .getRouteGeometry(
        fromCoords[1],
        fromCoords[0],
        toCoords[1],
        toCoords[0],
        legModesKey.split(","),
      )
      .then((res) => {
        if (active && Array.isArray(res?.segments)) {
          setRouteSegments(res.segments)
        }
      })
      .catch(() => {
        if (active) setRouteSegments([])
      })
    return () => {
      active = false
    }
  }, [mode, fromCoords?.[0], fromCoords?.[1], toCoords?.[0], toCoords?.[1], legModesKey])

  // Split transit GeoJSON into lines and station points
  const { transitLines, transitStations } = useMemo(() => {
    const features = transitGeoJson?.features ?? []
    const lines: any[] = []
    const stations: any[] = []
    for (const f of features) {
      const layer = f?.properties?.layer
      if (layer === "metro_line" || layer === "suburban_line") {
        lines.push(f)
      } else if (layer === "metro_station" || layer === "suburban_station") {
        stations.push(f)
      }
    }
    return { transitLines: lines, transitStations: stations }
  }, [transitGeoJson])

  // Compute choropleth style
  const wardBurdenMap = useMemo(() => {
    const map = new Map<number, number>()
    if (wardsList && Array.isArray(wardsList)) {
      for (const w of wardsList) {
        let b = w.burden
        if (beforeAfterMode === "after" && simulatedBurdens && simulatedBurdens[w.id] !== undefined) {
          b = simulatedBurdens[w.id]
        }
        map.set(w.id, b)
      }
    }
    return map
  }, [wardsList, beforeAfterMode, simulatedBurdens])

  const zoneStyle = (feature: any) => {
    const zid = feature?.properties?.id
    const burden = wardBurdenMap.get(zid) ?? feature?.properties?.burden ?? 15.0
    const level = burdenLevel(burden)
    const color =
      level === "green"
        ? "#2E9E5B"
        : level === "yellow"
        ? "#F2C94C"
        : level === "orange"
        ? "#F2994A"
        : "#D64545"

    const isSelected = selectedWard === zid
    return {
      fillColor: color,
      weight: isSelected ? 3 : 1,
      opacity: 0.9,
      color: isSelected ? "#0B5D5E" : "#FFFFFF",
      dashArray: isSelected ? "" : "2",
      fillOpacity: isSelected ? 0.72 : 0.42,
    }
  }

  const onEachZone = (feature: any, layer: L.Layer) => {
    const zid = feature?.properties?.id
    const zname = feature?.properties?.name
    const burden = wardBurdenMap.get(zid) ?? feature?.properties?.burden ?? 15.0

    layer.on({
      click: () => {
        if (zid) setWard(zid)
      },
    })
    layer.bindTooltip(
      `<strong>Zone ${zid}: ${zname}</strong><br/>Burden: ${burden}%`,
      { sticky: true },
    )
  }

  // Fallback straight-split lines only while route geometry API loads
  const displayedRouteLines = useMemo(() => {
    if (mode !== "plan") return []
    if (routeSegments.length > 0) {
      return routeSegments.map((seg) => ({
        positions: seg.positions,
        color: modes[seg.mode as keyof typeof modes]?.color ?? "#0B5D5E",
        mode: seg.mode,
        label: seg.label ?? seg.mode,
        approximate: seg.source === "straight_line_fallback",
      }))
    }
    if (!route || !Array.isArray(route.legs) || !fromCoords || !toCoords) return []
    const count = route.legs.length
    return route.legs.map((leg, i) => {
      const f1 = i / count
      const f2 = (i + 1) / count
      return {
        positions: [
          [
            fromCoords[1] + (toCoords[1] - fromCoords[1]) * f1,
            fromCoords[0] + (toCoords[0] - fromCoords[0]) * f1,
          ] as [number, number],
          [
            fromCoords[1] + (toCoords[1] - fromCoords[1]) * f2,
            fromCoords[0] + (toCoords[0] - fromCoords[0]) * f2,
          ] as [number, number],
        ],
        color: modes[leg.mode as keyof typeof modes]?.color ?? "#0B5D5E",
        mode: leg.mode,
        label: leg.mode,
        approximate: true,
      }
    })
  }, [mode, routeSegments, route, fromCoords, toCoords])

  // Compute fit bounds dynamically
  const fitBounds: L.LatLngBoundsExpression | null = useMemo(() => {
    if (mode === "planner") {
      return [
        [12.82, 80.02],
        [13.24, 80.34],
      ]
    }
    if (mode === "plan" && fromCoords && toCoords) {
      const pts: Array<[number, number]> = [
        [fromCoords[1], fromCoords[0]],
        [toCoords[1], toCoords[0]],
      ]
      for (const seg of displayedRouteLines) {
        for (const p of seg.positions) {
          pts.push(p)
        }
      }
      let minLat = pts[0][0],
        maxLat = pts[0][0],
        minLng = pts[0][1],
        maxLng = pts[0][1]
      for (const [lat, lng] of pts) {
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
        if (lng < minLng) minLng = lng
        if (lng > maxLng) maxLng = lng
      }
      return [
        [minLat, minLng],
        [maxLat, maxLng],
      ]
    }
    if (mode === "journey" && currentLocationCoords) {
      const cLat = currentLocationCoords[1]
      const cLng = currentLocationCoords[0]
      let minLat = cLat - 0.0055,
        maxLat = cLat + 0.0055,
        minLng = cLng - 0.0055,
        maxLng = cLng + 0.0055
      for (const s of nearbyStops ?? []) {
        const sLat = s.lat
        const sLng = s.lon ?? s.lng
        if (typeof sLat === "number" && typeof sLng === "number") {
          if (sLat < minLat) minLat = sLat
          if (sLat > maxLat) maxLat = sLat
          if (sLng < minLng) minLng = sLng
          if (sLng > maxLng) maxLng = sLng
        }
      }
      return [
        [minLat, minLng],
        [maxLat, maxLng],
      ]
    }
    return null
  }, [mode, fromCoords, toCoords, displayedRouteLines, currentLocationCoords, nearbyStops])

  const center: [number, number] = useMemo(() => {
    if (mode === "planner") return [13.06, 80.22]
    if (currentLocationCoords && currentLocationCoords[0] && currentLocationCoords[1]) {
      return [currentLocationCoords[1], currentLocationCoords[0]]
    }
    if (fromCoords && fromCoords[0] && fromCoords[1]) {
      return [fromCoords[1], fromCoords[0]]
    }
    return [13.0418, 80.2328]
  }, [mode, currentLocationCoords, fromCoords])

  const activeBasemap = tileError && basemap === "streets" ? BASEMAPS.light : BASEMAPS[basemap]

  const handleTileError = () => {
    if (!tileError && basemap === "streets") {
      setTileError(true)
    } else {
      setAllTilesFailed(true)
    }
  }

  return (
    <div className={`relative ${className} overflow-hidden`}>
      <MapContainer
        key={`namma-map-${mode}`}
        center={center}
        zoom={mode === "planner" ? 11 : 12}
        zoomControl={false}
        scrollWheelZoom={true}
        className="h-full w-full z-0"
        style={{ height: "100%", width: "100%", minHeight: "320px" }}
      >
        <ZoomControl position={mode === "planner" ? "bottomright" : "topleft"} />

        <TileLayer
          key={activeBasemap.url}
          attribution={activeBasemap.attribution}
          url={activeBasemap.url}
          maxZoom={19}
          eventHandlers={{
            tileerror: handleTileError,
          }}
        />

        <MapSizeInvalidator />
        <BoundsFitter bounds={fitBounds} maxZoom={mode === "journey" ? 16 : 14} />

        {/* Real Chennai Metro & Suburban Rail network overlay */}
        {showTransit && transitLines.length > 0 && (
          <>
            {transitLines.map((feat: any, idx: number) => {
              const coords: Array<[number, number]> = (feat.geometry?.coordinates ?? []).map(
                (p: [number, number]) => [p[1], p[0]],
              )
              const isMetro = feat.properties?.layer === "metro_line"
              return (
                <Polyline
                  key={`tline-${idx}`}
                  positions={coords}
                  pathOptions={{
                    color: feat.properties?.color ?? (isMetro ? "#1565C0" : "#0F766E"),
                    weight: isMetro ? 3 : 2,
                    opacity: mode === "planner" ? 0.55 : mode === "plan" ? 0.35 : 0.65,
                    dashArray: isMetro ? undefined : "5 4",
                  }}
                >
                  <Tooltip sticky>{feat.properties?.name}</Tooltip>
                </Polyline>
              )
            })}
            {transitStations.map((feat: any, idx: number) => {
              const [lon, lat] = feat.geometry?.coordinates ?? [0, 0]
              const isMetro = feat.properties?.layer === "metro_station"
              if (!lat || !lon) return null
              return (
                <CircleMarker
                  key={`tstn-${idx}`}
                  center={[lat, lon]}
                  radius={mode === "planner" ? 2.5 : 3.5}
                  pathOptions={{
                    color: feat.properties?.color ?? (isMetro ? "#1565C0" : "#0F766E"),
                    fillColor: "#FFFFFF",
                    fillOpacity: 1,
                    weight: 1.5,
                    opacity: mode === "planner" ? 0.6 : 0.85,
                  }}
                >
                  <Tooltip direction="top">{feat.properties?.name}</Tooltip>
                </CircleMarker>
              )
            })}
          </>
        )}

        {/* PLAN MODE */}
        {mode === "plan" && fromCoords && toCoords && (
          <>
            {displayedRouteLines.map((line, idx) => (
              <React.Fragment key={`rleg-${idx}`}>
                {/* White casing so route pops cleanly over street map */}
                <Polyline
                  positions={line.positions}
                  pathOptions={{
                    color: "#FFFFFF",
                    weight: 9,
                    opacity: 0.9,
                    lineCap: "round",
                    lineJoin: "round",
                  }}
                />
                <Polyline
                  positions={line.positions}
                  pathOptions={{
                    color: line.color,
                    weight: 5,
                    opacity: 0.95,
                    dashArray: line.approximate ? "8 6" : undefined,
                    lineCap: "round",
                    lineJoin: "round",
                  }}
                >
                  <Tooltip sticky>
                    <strong>{line.label}</strong>
                  </Tooltip>
                </Polyline>
              </React.Fragment>
            ))}
            <Marker position={[fromCoords[1], fromCoords[0]]} icon={createIcon("#0B5D5E", "A")}>
              <Popup>
                <strong>{fromLabel}</strong>
                <br />
                Origin
              </Popup>
            </Marker>
            <Marker position={[toCoords[1], toCoords[0]]} icon={createIcon("#D64545", "B")}>
              <Popup>
                <strong>{toLabel}</strong>
                <br />
                Destination
              </Popup>
            </Marker>
          </>
        )}

        {/* JOURNEY MODE */}
        {mode === "journey" && currentLocationCoords && (
          <>
            <Circle
              center={[currentLocationCoords[1], currentLocationCoords[0]]}
              radius={500}
              pathOptions={{
                color: "#0B5D5E",
                fillColor: "#0B5D5E",
                fillOpacity: 0.1,
                weight: 1.5,
                dashArray: "5 4",
              }}
            />
            <Marker
              position={[currentLocationCoords[1], currentLocationCoords[0]]}
              icon={createIcon("#0B5D5E", "●", true)}
            >
              <Popup>
                <strong>{currentLocationLabel}</strong>
                <br />
                Current location (500 m radius)
              </Popup>
            </Marker>
            {nearbyStops?.map((s) => {
              const sLat = s.lat
              const sLon = s.lon ?? s.lng
              if (typeof sLat !== "number" || typeof sLon !== "number") return null
              const sColor = modes[s.mode as keyof typeof modes]?.color ?? "#1565C0"
              const badge = s.mode === "metro" ? "M" : s.mode === "train" ? "S" : "B"
              return (
                <Marker
                  key={s.id}
                  position={[sLat, sLon]}
                  icon={createIcon(sColor, badge, highlightedPin === s.id)}
                >
                  <Popup>
                    <strong>{s.name}</strong>
                    <br />
                    {s.distance} m away
                  </Popup>
                </Marker>
              )
            })}
          </>
        )}

        {/* PLANNER CHOROPLETH MODE */}
        {mode === "planner" && zonesGeoJson && (
          <GeoJSON
            key={`geojson-${beforeAfterMode}-${wardsList?.length ?? 0}-${zonesGeoJson?.features?.length ?? 0}-${selectedWard}`}
            data={zonesGeoJson}
            style={zoneStyle}
            onEachFeature={onEachZone}
          />
        )}
      </MapContainer>

      {/* Compact basemap & rail layer controls */}
      <div
        className="absolute top-2.5 right-2.5 z-[400] flex items-center gap-1 bg-white/95 backdrop-blur-sm border border-[var(--hairline)] rounded-lg p-1 shadow-sm"
        style={{ fontSize: "10px", fontWeight: 600 }}
      >
        {(["streets", "light"] as BasemapKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTileError(false)
              setAllTilesFailed(false)
              setBasemap(key)
            }}
            className={`px-2 py-1 rounded-md transition-colors ${
              basemap === key
                ? "bg-[#0B5D5E] text-white"
                : "text-[#14202B] hover:bg-black/5"
            }`}
          >
            {BASEMAPS[key].label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowTransit((v) => !v)}
          className={`px-2 py-1 rounded-md border-l border-black/10 transition-colors ${
            showTransit ? "text-[#1565C0] bg-[#E8F1FC]" : "text-[#5B6670] hover:bg-black/5"
          }`}
          title="Toggle Metro & Suburban Rail lines"
        >
          Rail
        </button>
      </div>

      {/* Offline / tile fallback indicator */}
      {allTilesFailed && (
        <div className="absolute bottom-8 left-2 right-2 bg-amber-50 text-amber-800 text-xs px-3 py-1.5 rounded-lg shadow border border-amber-200 z-[400]">
          {t("mapOffline")}
        </div>
      )}
    </div>
  )
}

export function NammaMap(props: NammaMapProps) {
  return (
    <MapErrorBoundary
      fallback={
        <div className={props.className ?? "h-full w-full min-h-[340px]"}>
          <FallbackSvgMap
            fromName={props.fromLabel ?? (props.fromCoords ? "Origin" : undefined)}
            toName={props.toLabel ?? (props.toCoords ? "Destination" : undefined)}
          />
        </div>
      }
    >
      <NammaMapInner {...props} />
    </MapErrorBoundary>
  )
}
