"""
Extract real Chennai Metro Rail and Suburban Rail / MRTS geometries
from organizer shapefiles and KML into a compact WGS84 GeoJSON file:
  backend/data/transit_layers.geojson

Also creates a simplified MTC bus corridor index for route drawing:
  backend/data/bus_corridors.json
"""

import json
import math
import os
import xml.etree.ElementTree as ET
from pathlib import Path

import shapefile

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent
RAW_PT = ROOT_DIR / "data" / "raw" / "Theme7" / "Public Transport"
OUT_TRANSIT = BASE_DIR / "data" / "transit_layers.geojson"
OUT_BUS = BASE_DIR / "data" / "bus_corridors.json"
STATIONS_PATH = BASE_DIR / "data" / "stations.json"
OSM_CACHE_PATH = BASE_DIR / "data" / "osm_stations_cache.json"


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def utm44n_to_wgs84(easting: float, northing: float) -> tuple[float, float]:
    """Convert WGS 1984 UTM Zone 44N (EPSG:32644) meters to (lon, lat) degrees."""
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = f * (2.0 - f)
    e1 = (1.0 - math.sqrt(1.0 - e2)) / (1.0 + math.sqrt(1.0 - e2))
    k0 = 0.9996
    lon0 = math.radians(81.0)  # Zone 44N central meridian

    x = easting - 500000.0
    y = northing  # Northern hemisphere

    m = y / k0
    mu = m / (a * (1.0 - e2 / 4.0 - 3.0 * e2 ** 2 / 64.0 - 5.0 * e2 ** 3 / 256.0))

    phi1 = (
        mu
        + (3.0 * e1 / 2.0 - 27.0 * e1 ** 3 / 32.0) * math.sin(2.0 * mu)
        + (21.0 * e1 ** 2 / 16.0 - 55.0 * e1 ** 4 / 32.0) * math.sin(4.0 * mu)
        + (151.0 * e1 ** 3 / 96.0) * math.sin(6.0 * mu)
        + (1097.0 * e1 ** 4 / 512.0) * math.sin(8.0 * mu)
    )

    ep2 = e2 / (1.0 - e2)
    sin_p = math.sin(phi1)
    cos_p = math.cos(phi1)
    tan_p = math.tan(phi1)

    c1 = ep2 * cos_p ** 2
    t1 = tan_p ** 2
    n1 = a / math.sqrt(1.0 - e2 * sin_p ** 2)
    r1 = a * (1.0 - e2) / ((1.0 - e2 * sin_p ** 2) ** 1.5)
    d = x / (n1 * k0)

    lat = phi1 - (n1 * tan_p / r1) * (
        d ** 2 / 2.0
        - (5.0 + 3.0 * t1 + 10.0 * c1 - 4.0 * c1 ** 2 - 9.0 * ep2) * d ** 4 / 24.0
        + (61.0 + 90.0 * t1 + 298.0 * c1 + 45.0 * t1 ** 2 - 252.0 * ep2 - 3.0 * c1 ** 2) * d ** 6 / 720.0
    )
    lon = lon0 + (
        d
        - (1.0 + 2.0 * t1 + c1) * d ** 3 / 6.0
        + (5.0 - 2.0 * c1 + 28.0 * t1 - 3.0 * c1 ** 2 + 8.0 * ep2 + 24.0 * t1 ** 2) * d ** 5 / 120.0
    ) / cos_p

    return round(math.degrees(lon), 6), round(math.degrees(lat), 6)


def simplify_line(pts: list[list[float]], min_dist_deg: float = 0.0005) -> list[list[float]]:
    if len(pts) <= 2:
        return pts
    out = [pts[0]]
    min_d2 = min_dist_deg ** 2
    for p in pts[1:-1]:
        dx = p[0] - out[-1][0]
        dy = p[1] - out[-1][1]
        if dx * dx + dy * dy >= min_d2:
            out.append(p)
    out.append(pts[-1])
    return out


def split_parts(shape) -> list[list[list[float]]]:
    pts = [[round(p[0], 6), round(p[1], 6)] for p in shape.points]
    parts = list(shape.parts) + [len(pts)]
    segs = []
    for i in range(len(parts) - 1):
        seg = pts[parts[i]:parts[i + 1]]
        if len(seg) >= 2:
            segs.append(seg)
    return segs


def load_known_names() -> list[dict]:
    names = []
    if STATIONS_PATH.exists():
        for st in json.loads(STATIONS_PATH.read_text(encoding="utf-8")):
            if st.get("name"):
                names.append({
                    "name": st["name"],
                    "lat": st["lat"],
                    "lon": st["lon"],
                    "mode": st.get("mode", ""),
                })
    if OSM_CACHE_PATH.exists():
        for osm in json.loads(OSM_CACHE_PATH.read_text(encoding="utf-8")):
            if osm.get("name"):
                nm = osm["name"]
                if "water" in nm.lower() or "construction" in str(osm.get("osm_value", "")).lower():
                    continue
                names.append({
                    "name": nm,
                    "lat": osm["lat"],
                    "lon": osm["lon"],
                    "mode": "metro" if "metro" in nm.lower() else "train",
                })
    return names


def match_name(lon: float, lat: float, mode: str, known: list[dict], max_m: float = 350.0) -> str | None:
    best_name = None
    best_d = max_m
    for k in known:
        if mode and k["mode"] and k["mode"] != mode:
            continue
        d = haversine_m(lon, lat, k["lon"], k["lat"])
        if d < best_d:
            best_d = d
            best_name = k["name"]
    return best_name


def build_transit_geojson():
    features = []
    known = load_known_names()

    # 1. Operational Metro lines (Phase 1 Blue & Green lines only; Phase 2 dashed as corridor)
    metro_shp = RAW_PT / "Metro Rail" / "Operational_Metro.shp"
    sf = shapefile.Reader(str(metro_shp))
    for i in range(len(sf)):
        rec = sf.record(i).as_dict()
        corridor = str(rec.get("Corridors", "")).strip()
        phasing = str(rec.get("Phasing", "")).strip()
        if phasing != "Phase 1":
            continue
        color = "#1565C0" if "blue" in corridor.lower() else "#1B8A5A" if "green" in corridor.lower() else "#6B7280"
        for seg in split_parts(sf.shape(i)):
            simp = simplify_line(seg, 0.0003)
            if len(simp) >= 2:
                features.append({
                    "type": "Feature",
                    "properties": {
                        "layer": "metro_line",
                        "name": f"CMRL {corridor}",
                        "corridor": corridor,
                        "phasing": phasing,
                        "color": color,
                    },
                    "geometry": {"type": "LineString", "coordinates": simp},
                })

    # 2. Operational Metro Stations (deduplicated near Phase 1 lines)
    metro_stns_shp = RAW_PT / "Metro Rail" / "Operational_Metro_Stns.shp"
    sf_st = shapefile.Reader(str(metro_stns_shp))
    for i in range(len(sf_st)):
        rec = sf_st.record(i).as_dict()
        raw_name = str(rec.get("Name", "")).strip()
        lon, lat = sf_st.shape(i).points[0][:2]
        lon, lat = round(lon, 6), round(lat, 6)
        matched = match_name(lon, lat, "metro", known, 400.0)
        features.append({
            "type": "Feature",
            "properties": {
                "layer": "metro_station",
                "name": matched or raw_name,
                "named": matched is not None,
                "mode": "metro",
                "color": "#1565C0",
            },
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
        })

    # 3. Suburban Rail & MRTS lines (UTM 44N -> WGS84)
    rail_shp = RAW_PT / "Suburban Rail" / "Rail_Network_Updated.shp"
    sf_r = shapefile.Reader(str(rail_shp))
    for i in range(len(sf_r)):
        rec = sf_r.record(i).as_dict()
        rtype = str(rec.get("Type", "")).strip()
        segs = split_parts(sf_r.shape(i))
        for seg in segs:
            ll_seg = [list(utm44n_to_wgs84(p[0], p[1])) for p in seg]
            # Filter to Chennai metro bbox to keep compact
            if not any(79.85 <= p[0] <= 80.45 and 12.70 <= p[1] <= 13.45 for p in ll_seg):
                continue
            simp = simplify_line(ll_seg, 0.0005)
            if len(simp) >= 2:
                features.append({
                    "type": "Feature",
                    "properties": {
                        "layer": "suburban_line",
                        "name": f"Suburban Rail ({rtype})" if rtype else "Suburban Rail",
                        "mode": "train",
                        "color": "#0F766E",
                    },
                    "geometry": {"type": "LineString", "coordinates": simp},
                })

    # 4. Suburban Stations from KML
    kml_path = RAW_PT / "Suburban Rail" / "Suburban Stations.kml"
    if kml_path.exists():
        tree = ET.parse(str(kml_path))
        root = tree.getroot()
        ns = {"kml": "http://www.opengis.net/kml/2.2"}
        for pm in root.findall(".//kml:Placemark", ns):
            nm_el = pm.find("kml:name", ns)
            coord_el = pm.find(".//kml:coordinates", ns)
            if coord_el is None or not coord_el.text:
                continue
            parts = coord_el.text.strip().split(",")
            if len(parts) < 2:
                continue
            lon, lat = round(float(parts[0]), 6), round(float(parts[1]), 6)
            raw_name = nm_el.text.strip() if nm_el is not None and nm_el.text else "Station"
            matched = match_name(lon, lat, "train", known, 400.0)
            features.append({
                "type": "Feature",
                "properties": {
                    "layer": "suburban_station",
                    "name": matched or raw_name,
                    "named": matched is not None,
                    "mode": "train",
                    "color": "#0F766E",
                },
                "geometry": {"type": "Point", "coordinates": [lon, lat]},
            })

    fc = {"type": "FeatureCollection", "features": features}
    OUT_TRANSIT.write_text(json.dumps(fc, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_TRANSIT} ({OUT_TRANSIT.stat().st_size:,} bytes, {len(features)} features)")


def build_bus_corridors():
    """Keep simplified polylines for up to 1 representative shape per route_num (for route snapping)."""
    bus_shp = RAW_PT / "MTC" / "routes_merged.shp"
    sf = shapefile.Reader(str(bus_shp))
    routes = {}
    for rec, shp in zip(sf.records(), sf.shapes()):
        rnum = str(rec["route_num"]).strip()
        if not rnum or rnum in routes:
            continue
        pts = [[round(p[0], 5), round(p[1], 5)] for p in shp.points]
        simp = simplify_line(pts, 0.0012)
        if len(simp) >= 2:
            lons = [p[0] for p in simp]
            lats = [p[1] for p in simp]
            routes[rnum] = {
                "route_num": rnum,
                "source": str(rec["source"]).strip(),
                "destinat": str(rec["destinat"]).strip(),
                "bbox": [min(lons), min(lats), max(lons), max(lats)],
                "coords": simp,
            }
    OUT_BUS.write_text(json.dumps(routes, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_BUS} ({OUT_BUS.stat().st_size:,} bytes, {len(routes)} unique bus routes)")


if __name__ == "__main__":
    build_transit_geojson()
    build_bus_corridors()
