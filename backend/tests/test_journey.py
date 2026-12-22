"""
Tests for active journey state, remaining cost, and nearby connections.
"""

import pytest
from app.engine.router import router_engine

def test_remaining_journey_same_location():
    res = router_engine.remaining_journey("Guindy", "Guindy")
    assert res["fare"] == 0.0
    assert res["time"] == 0

def test_active_journey_tambaram_to_tnagar_from_guindy():
    # Apply journey from Tambaram to T. Nagar, route 2 (fare: 25)
    apply_res = router_engine.apply_journey(
        from_loc="Tambaram",
        to_loc="T. Nagar",
        route_id=2,
        session_id="test_session"
    )
    assert apply_res["success"] is True
    assert apply_res["totalFare"] == 25.0

    # Remaining from Guindy: spent first leg (10), remaining should be 15
    rem = router_engine.remaining_journey("Guindy", "T. Nagar", session_id="test_session")
    assert rem["fare"] == apply_res["remainingFare"]
    assert rem["fare"] < apply_res["totalFare"]
    assert rem["fare"] + apply_res["spentFare"] == apply_res["totalFare"]

def test_nearby_ordering():
    stops = router_engine.nearby_for("Guindy")
    assert len(stops) == 3
    # Nearest first
    assert stops[0]["distance"] <= stops[1]["distance"] <= stops[2]["distance"]
    # Modes present
    modes = [s["mode"] for s in stops]
    assert "ordinary" in modes
    assert "metro" in modes
    assert "train" in modes

