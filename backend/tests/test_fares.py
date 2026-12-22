"""
Tests for single source of truth for fares in fares.json.
"""

import os
import json
import pytest
from app.engine.fares import fare_engine
from app.config import settings

def test_fares_loaded_from_json():
    fares_path = os.path.join(settings.DATA_DIR, "fares.json")
    assert os.path.exists(fares_path)

    with open(fares_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    for mode in ["ordinary", "deluxe", "suburban", "metro", "share", "auto"]:
        assert fare_engine.get_fare(mode) == data["fares"][mode]

def test_unverified_fares_flagged():
    assert fare_engine.unverified_fares_exist() is True
    assert fare_engine.unverified_fare_count() > 0

def test_monthly_calculation_traces_to_fare():
    f = fare_engine.get_fare("ordinary")
    assert fare_engine.calculate_monthly(f, 44) == f * 44

def test_passes_available():
    assert fare_engine.get_pass_fare("ordinary_day_pass") == 50.0
    assert fare_engine.get_pass_fare("suburban_monthly_pass") == 300.0

