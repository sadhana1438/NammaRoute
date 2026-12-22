"""
Wards and Zones affordability router.
GET /api/wards
GET /api/wards/{id}
GET /api/map/zones
"""

from typing import Optional, List
from fastapi import APIRouter, Query, HTTPException
from app.models import WardsResponse, Ward
from app.engine.zones import zone_engine
from app.engine.map_geometry import map_geometry_engine

router = APIRouter(tags=["wards"])

@router.get("/api/wards", response_model=WardsResponse)
def get_wards(
    income: str = Query("All", description="Income filter (All, Low, Lower-middle, Middle)"),
    modes: Optional[List[str]] = Query(None, description="Selected transport modes"),
    q: str = Query("", description="Search term for ward id or name"),
    trips: int = Query(44, ge=22, le=66, description="Trips per month"),
    incomeMultiplier: float = Query(1.0, ge=0.4, le=2.5, description="Income multiplier"),
    womenShare: Optional[float] = Query(None, ge=0.0, le=1.0, description="Women share of commuters"),
    thresholds: str = Query("10,15,20", description="Threshold cuts: green,yellow,orange"),
    autoFareMultiplier: float = Query(1.0, ge=0.4, le=2.5, description="Auto / share auto fare multiplier"),
    minBurden: Optional[float] = Query(None, description="Minimum burden filter"),
    maxBurden: Optional[float] = Query(None, description="Maximum burden filter")
):
    # If called directly in tests without passing Query defaults
    if hasattr(trips, "default"): trips = trips.default
    if hasattr(incomeMultiplier, "default"): incomeMultiplier = incomeMultiplier.default
    if hasattr(womenShare, "default"): womenShare = womenShare.default
    if hasattr(thresholds, "default"): thresholds = thresholds.default
    if hasattr(autoFareMultiplier, "default"): autoFareMultiplier = autoFareMultiplier.default
    if hasattr(minBurden, "default"): minBurden = minBurden.default
    if hasattr(maxBurden, "default"): maxBurden = maxBurden.default

    # If modes passed as comma-separated or repeated param
    if modes and len(modes) == 1 and "," in modes[0]:
        modes = [m.strip() for m in modes[0].split(",")]
    return zone_engine.get_wards(
        income=income,
        modes=modes,
        q=q,
        trips=trips,
        income_multiplier=incomeMultiplier,
        women_share_override=womenShare,
        thresholds_str=thresholds,
        auto_fare_multiplier=autoFareMultiplier,
        min_burden=minBurden,
        max_burden=maxBurden
    )

@router.get("/api/wards/{ward_id}", response_model=Ward)
def get_ward_by_id(ward_id: int):
    ward = zone_engine.get_ward_by_id(ward_id)
    if not ward:
        raise HTTPException(status_code=404, detail=f"Ward / Zone ID {ward_id} not found")
    return ward

@router.get("/api/map/zones")
def get_map_zones():
    return zone_engine.get_map_zones_geojson()

@router.get("/api/map/transit")
def get_map_transit():
    """Real Chennai Metro Blue/Green lines, Suburban/MRTS rail lines, and station points."""
    return map_geometry_engine.transit_geojson

@router.get("/api/map/route-geometry")
def get_route_geometry(
    from_lat: float = Query(..., ge=12.0, le=14.0),
    from_lng: float = Query(..., ge=79.0, le=81.0),
    to_lat: float = Query(..., ge=12.0, le=14.0),
    to_lng: float = Query(..., ge=79.0, le=81.0),
    modes: str = Query("ordinary", description="Comma-separated leg modes, e.g. train,ordinary")
):
    """Snap route legs to real shapefile geometries (CMRL, Suburban Rail, MTC bus routes)."""
    mode_list = [m.strip() for m in modes.split(",") if m.strip()]
    segments = map_geometry_engine.get_route_geometry(from_lat, from_lng, to_lat, to_lng, mode_list)
    return {
        "segments": segments,
        "meta": {
            "sample": True,
            "estimates": True,
            "sources": ["Operational_Metro.shp", "Rail_Network_Updated.shp", "routes_merged.shp"],
            "verified": False,
            "disclaimer": "Real network geometry · estimated leg assignment",
        },
    }

