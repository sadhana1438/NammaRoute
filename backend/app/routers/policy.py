"""
Policy simulator router.
POST /api/policy/simulate
"""

from fastapi import APIRouter
from app.models import Policy, SimulationResult
from app.engine.policy import policy_simulator

router = APIRouter(prefix="/api/policy", tags=["policy"])

@router.post("/simulate", response_model=SimulationResult)
def simulate_policy(policy: Policy):
    return policy_simulator.simulate(policy)

