"""
Place search engine for NammaRoute.
Combines:
(a) Local index of 2,171 bus stops, 280 zones, stations, and landmark hubs using rapidfuzz
(b) External Photon API for Chennai bounding box (lon 79.9-80.45, lat 12.8-13.35)
(c) Fallback to Nominatim
(d) Persistent disk cache in backend/data/places_cache.json
"""

import os
import json
import time
import math
import urllib.request
import urllib.parse
from typing import List, Dict, Optional
from rapidfuzz import process, fuzz
from app.config import settings

CACHE_PATH = os.path.join(settings.DATA_DIR, "places_cache.json")

def haversine(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))

class PlaceSearchEngine:
    def __init__(self):
        self.local_items: List[dict] = []
        self.item_names: List[str] = []
        self.cache: Dict[str, List[dict]] = {}
        self._load_local_data()
        self._load_cache()

    def _load_cache(self):
        if os.path.exists(CACHE_PATH):
            try:
                with open(CACHE_PATH, "r", encoding="utf-8") as f:
                    self.cache = json.load(f)
            except Exception:
                self.cache = {}

    def _save_cache(self):
        try:
            with open(CACHE_PATH, "w", encoding="utf-8") as f:
                json.dump(self.cache, f, indent=2)
        except Exception:
            pass

    def _load_local_data(self):
        seen = set()

        # 1. Landmarks & Key Hubs
        landmarks = [
            ("Chromepet", 80.1406, 12.9516, "landmark"),
            ("Tidel Park", 80.2512, 12.9883, "landmark"),
            ("Tambaram", 80.1170, 12.9250, "landmark"),
            ("Guindy", 80.2108, 13.0092, "landmark"),
            ("T. Nagar", 80.2328, 13.0418, "landmark"),
            ("Avadi", 80.1023, 13.1197, "landmark"),
            ("Central", 80.2755, 13.0827, "landmark"),
            ("Ramapuram", 80.1782, 13.0315, "landmark"),
            ("Alandur", 80.2015, 13.0043, "landmark"),
            ("Velachery", 80.2209, 12.9815, "landmark"),
            ("Porur", 80.1558, 13.0382, "landmark"),
            ("Adyar", 80.2575, 13.0064, "landmark"),
            ("Vadapalani", 80.2132, 13.0500, "landmark"),
            ("Koyambedu", 80.1948, 13.0694, "landmark"),
            ("Saidapet", 80.2241, 13.0232, "landmark"),
            ("Besant Nagar", 80.2667, 12.9984, "landmark"),
            ("Sholinganallur", 80.2279, 12.9010, "landmark"),
            ("Kelambakkam", 80.2204, 12.7844, "landmark"),
            ("Semmancheri", 80.2255, 12.8710, "landmark"),
            ("Royapuram", 80.2946, 13.1132, "landmark"),
            ("Kundrathur", 80.0967, 12.9977, "landmark"),
        ]
        for name, lon, lat, typ in landmarks:
            key = (name.lower(), round(lon, 4), round(lat, 4))
            if key not in seen:
                seen.add(key)
                self.local_items.append({
                    "name": name,
                    "type": typ,
                    "lat": lat,
                    "lng": lon,
                    "source": "local_landmark"
                })

        # 2. Stations
        stn_path = os.path.join(settings.DATA_DIR, "stations.json")
        if os.path.exists(stn_path):
            with open(stn_path, "r", encoding="utf-8") as f:
                stations = json.load(f)
                for s in stations:
                    name = s.get("name") or s.get("place")
                    lon, lat = s["lon"], s["lat"]
                    key = (name.lower(), round(lon, 4), round(lat, 4))
                    if key not in seen:
                        seen.add(key)
                        self.local_items.append({
                            "name": name,
                            "type": s.get("type", "station"),
                            "lat": lat,
                            "lng": lon,
                            "source": "stations.json"
                        })

        # 3. Bus Stops
        stops_path = os.path.join(settings.DATA_DIR, "stops.json")
        if os.path.exists(stops_path):
            with open(stops_path, "r", encoding="utf-8") as f:
                stops = json.load(f)
                for st in stops:
                    name = st["name"]
                    lon, lat = st["lon"], st["lat"]
                    key = (name.lower(), round(lon, 4), round(lat, 4))
                    if key not in seen:
                        seen.add(key)
                        self.local_items.append({
                            "name": name,
                            "type": "busStop",
                            "lat": lat,
                            "lng": lon,
                            "source": "stops.json"
                        })

        # 4. Zones (TAZ)
        zones_path = os.path.join(settings.DATA_DIR, "zones.geojson")
        if os.path.exists(zones_path):
            with open(zones_path, "r", encoding="utf-8") as f:
                zdata = json.load(f)
                for feat in zdata.get("features", []):
                    props = feat.get("properties", {})
                    name = props.get("name")
                    lon, lat = props.get("centroid", (None, None))
                    if name and lon is not None:
                        key = (name.lower(), round(lon, 4), round(lat, 4))
                        if key not in seen:
                            seen.add(key)
                            self.local_items.append({
                                "name": f"Ward {props.get('id', '')}: {name}",
                                "type": "zone",
                                "lat": lat,
                                "lng": lon,
                                "source": "zones.geojson"
                            })

        self.item_names = [item["name"] for item in self.local_items]
        print(f"Loaded {len(self.local_items)} searchable local places.")

    def search(self, query: str, limit: int = 8) -> List[dict]:
        q = query.strip()
        if len(q) < 2:
            return []

        cache_key = q.lower()
        if cache_key in self.cache:
            return self.cache[cache_key][:limit]

        results = []
        seen_names = set()

        # Phase 1: Prefix match on local index
        q_lower = q.lower()
        for idx, item in enumerate(self.local_items):
            name_lower = item["name"].lower()
            if name_lower.startswith(q_lower):
                if name_lower not in seen_names:
                    seen_names.add(name_lower)
                    results.append(item)
                    if len(results) >= limit:
                        break

        # Phase 2: Rapidfuzz token matching
        if len(results) < limit:
            matches = process.extract(
                q,
                self.item_names,
                scorer=fuzz.WRatio,
                limit=limit * 2,
                score_cutoff=65.0
            )
            for match_name, score, match_idx in matches:
                item = self.local_items[match_idx]
                n_low = item["name"].lower()
                if n_low not in seen_names:
                    seen_names.add(n_low)
                    results.append(item)
                    if len(results) >= limit:
                        break

        # Phase 3: External Photon API if fewer than 5 results
        if len(results) < 5:
            external = self._fetch_photon(q)
            for ext in external:
                n_low = ext["name"].lower()
                if n_low not in seen_names:
                    seen_names.add(n_low)
                    results.append(ext)
                    if len(results) >= limit:
                        break

        self.cache[cache_key] = results
        self._save_cache()
        return results[:limit]

    def _fetch_photon(self, query: str) -> List[dict]:
        """Fetch from Photon geocoder limited to Chennai box."""
        url = f"https://photon.komoot.io/api/?q={urllib.parse.quote(query)}&lat=13.0827&lon=80.2707&limit=10"
        results = []
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "NammaRoute-Chennai/1.0 (transit search)"})
            with urllib.request.urlopen(req, timeout=3.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                for f in data.get("features", []):
                    coords = f.get("geometry", {}).get("coordinates", [])
                    props = f.get("properties", {})
                    if len(coords) >= 2:
                        lon, lat = coords[0], coords[1]
                        # Chennai bbox: lon 79.9 - 80.45, lat 12.8 - 13.35
                        if 79.9 <= lon <= 80.45 and 12.8 <= lat <= 13.35:
                            name = props.get("name")
                            city = props.get("city") or props.get("district") or "Chennai"
                            full_name = f"{name}, {city}" if name else city
                            results.append({
                                "name": full_name,
                                "type": props.get("osm_value", "place"),
                                "lat": lat,
                                "lng": lon,
                                "source": "photon_osm"
                            })
        except Exception:
            pass
        return results

    def reverse(self, lat: float, lng: float) -> dict:
        """Finds nearest landmark, stop or station."""
        best_item = None
        min_dist = float("inf")
        for item in self.local_items:
            d = haversine(lng, lat, item["lng"], item["lat"])
            if d < min_dist:
                min_dist = d
                best_item = item

        if best_item and min_dist < 2000:
            return {
                "name": best_item["name"],
                "lat": best_item["lat"],
                "lng": best_item["lng"],
                "distance_m": round(min_dist, 1),
                "type": best_item["type"],
                "source": best_item["source"]
            }

        return {
            "name": f"Location ({round(lat, 4)}, {round(lng, 4)})",
            "lat": lat,
            "lng": lng,
            "distance_m": 0,
            "type": "custom",
            "source": "gps"
        }

place_search_engine = PlaceSearchEngine()

