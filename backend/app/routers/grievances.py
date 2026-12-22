"""
Grievances router.
POST /api/grievances
GET  /api/grievances/stats
"""

from fastapi import APIRouter
from app.models import GrievanceCreate, GrievanceResponse
from app.services.grievances import grievance_service

router = APIRouter(prefix="/api/grievances", tags=["grievances"])

@router.post("", response_model=GrievanceResponse)
def submit_grievance(data: GrievanceCreate):
    return grievance_service.create(data)

@router.get("/stats")
def get_grievance_stats():
    return grievance_service.get_stats()

