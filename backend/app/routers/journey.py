"""
Journey router.
GET  /api/journey/remaining
GET  /api/journey/nearby
GET  /api/journey/alternatives
POST /api/journey/apply
"""

from typing import Optional, List
from fastapi import APIRouter, Query
from app.models import (
    RemainingJourneyResponse, NearbyStop, RouteOption,
    ApplyJourneyRequest, ApplyJourneyResponse
)
from app.engine.router import router_engine

router = APIRouter(prefix="/api/journey", tags=["journey"])

@router.get("/remaining", response_model=RemainingJourneyResponse)
def get_remaining_journey(
    location: str = Query("Guindy"),
    destination: str = Query("T. Nagar"),
    session_id: str = Query("default_session")
):
    return router_engine.remaining_journey(location, destination, session_id=session_id)

@router.get("/nearby", response_model=List[NearbyStop])
def get_nearby_stops(
    location: str = Query("Guindy")
):
    return router_engine.nearby_for(location)

@router.get("/alternatives", response_model=List[RouteOption])
def get_alternatives(
    location: str = Query("Guindy"),
    destination: Optional[str] = Query(None)
):
    return router_engine.alternatives_for(location, destination)

@router.post("/apply", response_model=ApplyJourneyResponse)
def apply_journey(
    req: ApplyJourneyRequest,
    session_id: str = Query("default_session")
):
    return router_engine.apply_journey(
        from_loc=req.from_loc,
        to_loc=req.to_loc,
        route_id=req.routeId,
        session_id=session_id
    )

