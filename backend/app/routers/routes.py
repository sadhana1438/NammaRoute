"""
Routes planning router.
POST /api/routes/plan
"""

from fastapi import APIRouter
from app.models import PlanRequest, PlanResponse
from app.engine.router import router_engine

router = APIRouter(prefix="/api/routes", tags=["routes"])

@router.post("/plan", response_model=PlanResponse)
def plan_route(req: PlanRequest):
    result = router_engine.plan_routes(
        from_loc=req.from_loc,
        to_loc=req.to_loc,
        budget=req.budget,
        income=req.income,
        trips=req.trips,
        preferences=req.preferences,
        traveller=req.traveller
    )
    return result

