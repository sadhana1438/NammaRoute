"""
Stats router.
GET /api/stats/home
"""

from fastapi import APIRouter
from app.models import StatsHomeResponse
from app.engine.zones import zone_engine

router = APIRouter(prefix="/api/stats", tags=["stats"])

@router.get("/home", response_model=StatsHomeResponse)
def get_home_stats():
    return zone_engine.get_home_stats()

