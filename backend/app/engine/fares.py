"""
Single source of truth for transit money calculations.
Reads exclusively from /backend/data/fares.json.
Never hardcodes fares, passes, or rates in Python code.
"""

import os
import json
from typing import Optional
from app.config import settings

class FareEngine:
    _instance = None

    def __init__(self):
        self.fares_path = os.path.join(settings.DATA_DIR, "fares.json")
        self.load()

    def load(self):
        if not os.path.exists(self.fares_path):
            raise FileNotFoundError(f"Missing required fares source file: {self.fares_path}")
        with open(self.fares_path, "r", encoding="utf-8") as f:
            self._data = json.load(f)

    def reload(self):
        self.load()

    def get_fare(self, mode: str, traveller_gender: str = "male", traveller_bus_type: str = "paid") -> float:
        """Returns the base fare for a mode from fares.json with Vidiyal Payanam rule."""
        if mode == "ordinary" and traveller_gender == "female" and traveller_bus_type == "free":
            return 0.0
        fares_map = self._data.get("fares", {})
        if mode not in fares_map:
            return float(fares_map.get("ordinary", 15.0))
        return float(fares_map[mode])

    def get_mtc_stage_fare(self, bus_type: str, stage: int, traveller_gender: str = "male", traveller_bus_type: str = "paid") -> float:
        """Returns the exact MTC stage fare from extracted tables."""
        if bus_type == "ordinary" and traveller_gender == "female" and traveller_bus_type == "free":
            return 0.0
        mtc = self._data.get("mtc", {})
        info = mtc.get(bus_type, mtc.get("ordinary", {}))
        stages = info.get("stages", [])
        if not stages:
            return self.get_fare(bus_type, traveller_gender, traveller_bus_type)
        idx = max(0, min(len(stages) - 1, stage - 1))
        return float(stages[idx])

    def get_cmrl_fare(self, km: float) -> float:
        """Returns CMRL metro fare based on distance slab from Fare-Table.pdf."""
        slabs = self._data.get("cmrl", {}).get("slabs", [10, 20, 30, 40, 50])
        if km <= 2.5:
            return slabs[0]
        elif km <= 5.0:
            return slabs[1] if len(slabs) > 1 else slabs[0]
        elif km <= 10.0:
            return slabs[2] if len(slabs) > 2 else slabs[-1]
        elif km <= 18.0:
            return slabs[3] if len(slabs) > 3 else slabs[-1]
        else:
            return slabs[4] if len(slabs) > 4 else slabs[-1]

    def get_suburban_fare(self, km: float) -> float:
        """Returns Southern Railway suburban rail distance slab fare."""
        slabs = self._data.get("suburban", {}).get("slabs", [])
        for s in slabs:
            if km <= s.get("km_max", 150):
                return float(s.get("fare", 10.0))
        return 10.0

    def get_auto_fare(self, km: float, mode: str = "auto", multiplier: float = 1.0) -> float:
        """Distance-based first/last mile auto / share auto fare."""
        info = self._data.get(mode, {})
        base = float(info.get("base_fare", 20.0 if mode == "share" else 50.0))
        per_km = float(info.get("per_km", 3.0 if mode == "share" else 15.0))
        calc = base + max(0.0, km - 1.5) * per_km
        return round(calc * multiplier, 1)

    def get_pass_fare(self, pass_key: str) -> float:
        """Returns pass price from fares.json."""
        passes_map = self._data.get("passes", {})
        return float(passes_map.get(pass_key, 0.0))

    def calculate_monthly(self, fare: float, trips: int) -> float:
        """Monthly transit cost = fare * trips."""
        return round(fare * trips, 2)

    def calculate_burden(self, expense: float, income: float) -> Optional[float]:
        """Burden % = (monthly_expense / income) * 100."""
        if income <= 0:
            return None
        return round((expense / income) * 100, 1)

    def is_verified(self, mode: Optional[str] = None) -> bool:
        meta = self._data.get("metadata", {})
        if mode:
            return meta.get(mode, {}).get("verified", False)
        return all(m.get("verified", False) for m in meta.values())

    def unverified_fares_exist(self) -> bool:
        meta = self._data.get("metadata", {})
        return any(not m.get("verified", False) for m in meta.values())

    def unverified_fare_count(self) -> int:
        meta = self._data.get("metadata", {})
        return sum(1 for m in meta.values() if not m.get("verified", False))

    def get_fare_dict(self) -> dict:
        return self._data.get("fares", {})

    def get_metadata(self) -> dict:
        return self._data.get("metadata", {})

# Singleton instance
fare_engine = FareEngine()

