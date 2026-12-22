"""
Serves real Chennai transit GeoJSON layers (Metro, Suburban Rail, Stations)
and snaps route legs to real shapefile geometries (MTC bus routes, CMRL lines,
Suburban / MRTS tracks) for accurate map display.
"""

import json
import math
from pathlib import Path
from typing import Optional

import networkx as nx

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
TRANSIT_PATH = DATA_DIR / "transit_layers.geojson"
BUS_CORRIDORS_PATH = DATA_DIR / "bus_corridors.json"


def _haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class MapGeometryEngine:
    def __init__(self):
        self.transit_geojson = {"type": "FeatureCollection", "features": []}
        self.bus_corridors: dict = {}
        self.metro_graph = nx.Graph()
        self.rail_graph = nx.Graph()
        self._load()

    def _load(self):
        if TRANSIT_PATH.exists():
            self.transit_geojson = json.loads(TRANSIT_PATH.read_text(encoding="utf-8"))
            self._build_line_graph(self.metro_graph, "metro_line")
            self._build_line_graph(self.rail_graph, "suburban_line")
        if BUS_CORRIDORS_PATH.exists():
            self.bus_corridors = json.loads(BUS_CORRIDORS_PATH.read_text(encoding="utf-8"))

    def _node_key(self, lon: float, lat: float) -> tuple[float, float]:
        # Snap endpoints within ~50m so separate polyline segments connect cleanly
        return (round(lon, 4), round(lat, 4))

    def _build_line_graph(self, g: nx.Graph, layer_name: str):
        nodes = []
        for feat in self.transit_geojson.get("features", []):
            props = feat.get("properties", {})
            if props.get("layer") != layer_name:
                continue
            geom = feat.get("geometry", {})
            if geom.get("type") != "LineString":
                continue
            coords = geom.get("coordinates", [])
            for i in range(len(coords) - 1):
                u = self._node_key(coords[i][0], coords[i][1])
                v = self._node_key(coords[i + 1][0], coords[i + 1][1])
                if u == v:
                    continue
                d = _haversine_m(u[0], u[1], v[0], v[1])
                g.add_edge(u, v, weight=d)
                nodes.append(u)
                nodes.append(v)

        # Bridge tiny gaps (< 250m) between segments/interchanges (e.g., Alandur Blue/Green)
        unique_nodes = list(g.nodes())
        for i, u in enumerate(unique_nodes):
            # Only consider degree-1 endpoints or junction snapping
            for v in unique_nodes[i + 1:]:
                if abs(u[0] - v[0]) > 0.0025 or abs(u[1] - v[1]) > 0.0025:
                    continue
                if g.has_edge(u, v):
                    continue
                d = _haversine_m(u[0], u[1], v[0], v[1])
                if d < 220.0:
                    g.add_edge(u, v, weight=d)

    def _nearest_graph_node(self, g: nx.Graph, lon: float, lat: float) -> Optional[tuple[float, float]]:
        best = None
        best_d = float("inf")
        for n in g.nodes():
            d = _haversine_m(lon, lat, n[0], n[1])
            if d < best_d:
                best_d = d
                best = n
        return best

    def _trace_graph(self, g: nx.Graph, lon1: float, lat1: float, lon2: float, lat2: float) -> Optional[list[list[float]]]:
        if len(g) == 0:
            return None
        u = self._nearest_graph_node(g, lon1, lat1)
        v = self._nearest_graph_node(g, lon2, lat2)
        if not u or not v or u == v:
            return None
        try:
            path = nx.shortest_path(g, u, v, weight="weight")
            return [[round(p[1], 5), round(p[0], 5)] for p in path]  # [lat, lon] for Leaflet
        except (nx.NetworkXNoPath, nx.NodeNotFound):
            return None

    def _find_bus_segment(self, lon1: float, lat1: float, lon2: float, lat2: float) -> tuple[Optional[list[list[float]]], Optional[str]]:
        """Find the best real MTC bus polyline passing near both origin and destination."""
        best_score = 4500.0  # sum of distances (m) must be reasonable
        best_route = None
        best_seg = None

        min_lon, max_lon = min(lon1, lon2) - 0.025, max(lon1, lon2) + 0.025
        min_lat, max_lat = min(lat1, lat2) - 0.025, max(lat1, lat2) + 0.025

        for rnum, data in self.bus_corridors.items():
            bx1, by1, bx2, by2 = data["bbox"]
            # Quick bbox reject
            if bx2 < min_lon or bx1 > max_lon or by2 < min_lat or by1 > max_lat:
                continue
            coords = data["coords"]
            d1_best, i1 = float("inf"), 0
            d2_best, i2 = float("inf"), 0
            for idx, pt in enumerate(coords):
                d1 = _haversine_m(lon1, lat1, pt[0], pt[1])
                if d1 < d1_best:
                    d1_best, i1 = d1, idx
                d2 = _haversine_m(lon2, lat2, pt[0], pt[1])
                if d2 < d2_best:
                    d2_best, i2 = d2, idx
            score = d1_best + d2_best
            if score < best_score and d1_best < 2200 and d2_best < 2200 and i1 != i2:
                best_score = score
                best_route = rnum
                lo, hi = (i1, i2) if i1 < i2 else (i2, i1)
                seg = coords[lo:hi + 1]
                if i1 > i2:
                    seg = list(reversed(seg))
                best_seg = [[round(p[1], 5), round(p[0], 5)] for p in seg]  # [lat, lon]

        return best_seg, best_route

    def get_route_geometry(
        self,
        from_lat: float,
        from_lng: float,
        to_lat: float,
        to_lng: float,
        modes: list[str],
    ) -> list[dict]:
        """Return Leaflet [lat, lon] polylines for each leg snapped to real Chennai corridors."""
        if not modes:
            modes = ["ordinary"]

        count = len(modes)
        # Split endpoints for multi-leg journeys; for 1 leg use full origin->destination
        segments = []
        for idx, mode in enumerate(modes):
            f1 = idx / count
            f2 = (idx + 1) / count
            s_lon = from_lng + (to_lng - from_lng) * f1
            s_lat = from_lat + (to_lat - from_lat) * f1
            e_lon = from_lng + (to_lng - from_lng) * f2
            e_lat = from_lat + (to_lat - from_lat) * f2

            coords = None
            label = None
            source = "approximate"

            if mode == "metro":
                traced = self._trace_graph(self.metro_graph, s_lon, s_lat, e_lon, e_lat)
                if traced and len(traced) >= 2:
                    # Include short access connectors only at journey start/end
                    coords = ([[round(s_lat, 5), round(s_lon, 5)]] if idx == 0 else []) + traced + ([[round(e_lat, 5), round(e_lon, 5)]] if idx == count - 1 else [])
                    label = "CMRL Metro Line"
                    source = "Operational_Metro.shp"
            elif mode == "train":
                traced = self._trace_graph(self.rail_graph, s_lon, s_lat, e_lon, e_lat)
                if traced and len(traced) >= 2:
                    coords = ([[round(s_lat, 5), round(s_lon, 5)]] if idx == 0 else []) + traced + ([[round(e_lat, 5), round(e_lon, 5)]] if idx == count - 1 else [])
                    label = "Suburban Rail / MRTS"
                    source = "Rail_Network_Updated.shp"
            elif mode in ("ordinary", "deluxe"):
                bus_seg, rnum = self._find_bus_segment(s_lon, s_lat, e_lon, e_lat)
                if bus_seg and len(bus_seg) >= 2:
                    coords = [[round(s_lat, 5), round(s_lon, 5)]] + bus_seg + [[round(e_lat, 5), round(e_lon, 5)]]
                    label = f"MTC Route {rnum}"
                    source = "routes_merged.shp"

            if not coords or len(coords) < 2:
                # Fallback to best real bus road corridor for share/auto/missing rail match
                bus_seg, rnum = self._find_bus_segment(s_lon, s_lat, e_lon, e_lat)
                if bus_seg and len(bus_seg) >= 2:
                    coords = [[round(s_lat, 5), round(s_lon, 5)]] + bus_seg + [[round(e_lat, 5), round(e_lon, 5)]]
                    label = f"Road corridor (via {rnum})"
                    source = "routes_merged.shp"
                else:
                    coords = [
                        [round(s_lat, 5), round(s_lon, 5)],
                        [round(e_lat, 5), round(e_lon, 5)],
                    ]
                    label = mode
                    source = "straight_line_fallback"

            segments.append({
                "mode": mode,
                "label": label,
                "source": source,
                "positions": coords,
            })

        # Ensure contiguous connection between consecutive legs on the map
        for i in range(len(segments) - 1):
            curr_end = segments[i]["positions"][-1]
            next_start = segments[i + 1]["positions"][0]
            if _haversine_m(curr_end[1], curr_end[0], next_start[1], next_start[0]) > 50:
                segments[i]["positions"].append(next_start)

        return segments


map_geometry_engine = MapGeometryEngine()
