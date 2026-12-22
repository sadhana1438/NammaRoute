"""
Config router.
GET /api/config
"""

from fastapi import APIRouter
from app.services.places import get_app_config
from app.models import MetaInfo

router = APIRouter(prefix="/api/config", tags=["config"])

@router.get("")
def read_config():
    config = get_app_config()
    config["meta"] = MetaInfo().model_dump()
    return config

