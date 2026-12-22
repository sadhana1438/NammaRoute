"""
Places, Modes and App Configuration service.
Mirrors UI themes, codes, colors, thresholds, and defaults.
"""

from app.engine.graph import PLACES
from app.engine.fares import fare_engine

MODES_CONFIG = {
    "ordinary": {
        "label": "MTC Ordinary bus",
        "short": "Ordinary bus",
        "icon": "bus",
        "color": "#FFC20E",
        "code": "B1"
    },
    "deluxe": {
        "label": "MTC Deluxe bus",
        "short": "Deluxe bus",
        "icon": "bus",
        "color": "#F59E0B",
        "code": "B2"
    },
    "metro": {
        "label": "Metro",
        "short": "Metro",
        "icon": "metro",
        "color": "#1565C0",
        "code": "M"
    },
    "train": {
        "label": "Suburban train",
        "short": "Suburban train",
        "icon": "train",
        "color": "#1B8A5A",
        "code": "S"
    },
    "share": {
        "label": "Share auto",
        "short": "Share auto",
        "icon": "auto",
        "color": "#0B5D5E",
        "code": "SA"
    },
    "auto": {
        "label": "Auto",
        "short": "Auto",
        "icon": "auto",
        "color": "#14202B",
        "code": "A"
    }
}

THRESHOLDS = {
    "green": 10.0,
    "yellow": 15.0,
    "orange": 20.0
}

DEFAULTS = {
    "plan": {
        "from": "Chromepet",
        "to": "Tidel Park",
        "budget": 50,
        "income": "13500",
        "trips": 44,
        "preferences": ["cheapest"]
    },
    "policy": {
        "transfer": 50,
        "cap": 50,
        "ordinary": 30,
        "frequency": 20,
        "feeder": True
    }
}

def get_app_config() -> dict:
    return {
        "places": PLACES,
        "modes": MODES_CONFIG,
        "thresholds": THRESHOLDS,
        "defaults": DEFAULTS,
        "fares": fare_engine.get_fare_dict()
    }

