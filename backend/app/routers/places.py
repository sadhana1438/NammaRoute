"""
Place Search & Geocoding router.
GET /api/places/search?q=
GET /api/places/reverse?lat=&lng=
"""

from typing import List, Optional
from fastapi import APIRouter, Query
from app.services.search import place_search_engine
from app.models import PlaceSearchResult

router = APIRouter(prefix="/api/places", tags=["places"])

@router.get("/search", response_model=List[PlaceSearchResult])
def search_places(
    q: str = Query(..., min_length=1, description="Search query string"),
    limit: int = Query(8, ge=1, le=25)
):
    results = place_search_engine.search(q, limit=limit)
    return results

@router.get("/reverse")
def reverse_geocode(
    lat: float = Query(..., ge=12.0, le=14.0),
    lng: float = Query(..., ge=79.0, le=81.0)
):
    return place_search_engine.reverse(lat, lng)

