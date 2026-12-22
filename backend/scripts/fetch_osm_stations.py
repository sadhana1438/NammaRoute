"""
Fetch Chennai transit stations from OpenStreetMap (via Photon OSM API) and cache them.
Matches railway, subway, suburban, and public transit stations in Chennai bounding box.
"""

import os
import json
import urllib.request
import urllib.parse

CACHE_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "osm_stations_cache.json")

def fetch_stations():
    print("Fetching OpenStreetMap station names via Photon API for Chennai...")
    queries = [
        "metro station",
        "railway station",
        "suburban station",
        "MRTS station",
        "train station"
    ]
    
    all_stations = {}
    
    for q in queries:
        url = f"https://photon.komoot.io/api/?q={urllib.parse.quote(q)}&lat=13.0827&lon=80.2707&limit=100"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "NammaRoute-Chennai/1.0 (transit research)"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                features = data.get("features", [])
                for f in features:
                    props = f.get("properties", {})
                    coords = f.get("geometry", {}).get("coordinates", [])
                    if len(coords) >= 2:
                        lon, lat = coords[0], coords[1]
                        # Bounding box filter for Chennai Metropolitan Area (lon: 79.9 - 80.45, lat: 12.8 - 13.35)
                        if 79.9 <= lon <= 80.45 and 12.8 <= lat <= 13.35:
                            name = props.get("name")
                            if name:
                                key = f"{name.strip()}_{round(lon, 4)}_{round(lat, 4)}"
                                all_stations[key] = {
                                    "name": name.strip(),
                                    "lat": lat,
                                    "lon": lon,
                                    "osm_type": props.get("osm_type"),
                                    "osm_value": props.get("osm_value")
                                }
        except Exception as e:
            print(f"Error fetching query '{q}': {e}")
            
    station_list = list(all_stations.values())
    print(f"Aggregated {len(station_list)} unique OSM station entries in Chennai.")
    
    with open(CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(station_list, f, indent=2)
        
    return station_list

if __name__ == "__main__":
    fetch_stations()
