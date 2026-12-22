"""
Health & Assumptions router.
GET /api/health
GET /api/assumptions
"""

import os
from fastapi import APIRouter
from app.config import settings
from app.models import HealthResponse
from app.engine.fares import fare_engine

router = APIRouter(tags=["health"])

ASSUMPTIONS_DOCUMENTATION = [
    {
        "id": "ASM-01",
        "domain": "Transit Fares",
        "assumption": "Base transit fares seeded with sample values (Ordinary bus ₹15, Deluxe ₹35, Suburban rail ₹10, Metro ₹40, Share auto ₹20).",
        "verified": fare_engine.is_verified(),
        "source": "Sample values from UI prototype. Official PT Fare Structure.pdf contained hyperlinks only, no numbers."
    },
    {
        "id": "ASM-02",
        "domain": "Income Proxy",
        "assumption": "Zone monthly income estimated from CMA geography (Core Old Corporation median ₹16,500, Periphery ₹12,500).",
        "verified": False,
        "source": "Assumed proxy based on TAZ old-CMA area and employment center proximity."
    },
    {
        "id": "ASM-03",
        "domain": "Gender Split",
        "assumption": "Women commuters share in public transit assumed at 45% (0.45) across all zones for Vidiyal Payanam calculations.",
        "verified": False,
        "source": "Assumed based on CUMTA modal split target."
    },
    {
        "id": "ASM-04",
        "domain": "Vehicle Tracking",
        "assumption": "No live vehicle GPS tracking is implied. All arrivals and headways represent scheduled or sample timetables.",
        "verified": False,
        "source": "Sample headways (8-12m bus, 7-10m metro, 15-20m train)."
    },
    {
        "id": "ASM-05",
        "domain": "Station Names & Locations",
        "assumption": "Metro and Suburban stations snapped within 300m of curated place coordinates. Generic shapefile names mapped to real stations.",
        "verified": False,
        "source": "Snapping analysis against Operational_Metro_Stns.shp and Suburban Stations.kml."
    },
    {
        "id": "ASM-06",
        "domain": "Station Step-Free Accessibility",
        "assumption": "All CMRL Metro stations assumed step-free (equipped with elevators). Suburban rail stations assumed step-free: false unless specifically verified.",
        "verified": False,
        "source": "Operational CMRL standard specification."
    }
]

@router.get("/api/health", response_model=HealthResponse)
def get_health():
    # Check data files exist
    required_files = [
        "fares.json", "zones.geojson", "stops.json",
        "stations.json", "bus_routes.json", "income_proxy.csv"
    ]
    data_ok = all(os.path.exists(os.path.join(settings.DATA_DIR, f)) for f in required_files)

    gemini_ok = bool(settings.GEMINI_API_KEY)
    unverified = fare_engine.unverified_fares_exist()
    unverified_count = fare_engine.unverified_fare_count()

    return HealthResponse(
        status="healthy" if data_ok else "degraded",
        gemini=gemini_ok,
        model=settings.GEMINI_MODEL,
        gemini_model=settings.GEMINI_MODEL,
        data=data_ok,
        unverified_fares=unverified,
        unverified_fare_count=unverified_count,
        message="Backend running cleanly with fares.json source of truth."
    )

@router.get("/api/assumptions")
def get_assumptions():
    return {
        "assumptions": ASSUMPTIONS_DOCUMENTATION,
        "unverifiedFares": fare_engine.unverified_fares_exist(),
        "unverifiedFareCount": fare_engine.unverified_fare_count()
    }

