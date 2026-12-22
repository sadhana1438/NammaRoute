"""
Smoke tests verifying all API router functions directly and reliably.
"""

import pytest
from app.routers import (
    config, routes, stats, wards, policy,
    journey, chat, grievances, health
)
from app.models import (
    PlanRequest, Policy, ApplyJourneyRequest,
    ChatRequest, GrievanceCreate
)

def test_config_endpoint():
    res = config.read_config()
    assert "places" in res
    assert len(res["places"]) == 7
    assert "modes" in res
    assert "thresholds" in res

def test_routes_plan_endpoint():
    req = PlanRequest(
        from_loc="Chromepet",
        to_loc="Tidel Park",
        budget=50,
        income="13500",
        trips=44,
        preferences=["cheapest"]
    )
    res = routes.plan_route(req)
    assert len(res["options"]) >= 3
    assert res["options"][0]["badge"] == "Cheapest"
    assert "withinBudget" in res
    assert res["meta"]["sample"] is True

def test_stats_home_endpoint():
    res = stats.get_home_stats()
    assert res["zonesAnalysed"] == 280
    assert res["avgBurden"] > 0
    assert res["possibleMonthlySaving"] > 0

def test_wards_endpoints():
    # Filtered
    res = wards.get_wards(income="Low", modes=["ordinary", "metro"], q="Alandur")
    assert len(res.wards) >= 1
    assert res.wards[0].name == "Alandur"

    # Single
    w = wards.get_ward_by_id(160)
    assert w.id == 160
    assert w.unit == "zone"

    # Map GeoJSON
    geojson = wards.get_map_zones()
    assert geojson["type"] == "FeatureCollection"
    assert len(geojson["features"]) == 280

def test_policy_simulate_endpoint():
    pol = Policy(transfer=50, cap=50, ordinary=30, frequency=20, feeder=True)
    res = policy.simulate_policy(pol)
    assert res.savings > 0
    assert len(res.impacts) == 5
    assert res.impacts[0].label == "transferDiscount"

def test_journey_endpoints():
    # Remaining
    rem = journey.get_remaining_journey(location="Guindy", destination="T. Nagar")
    assert rem["fare"] > 0
    assert rem["time"] > 0

    # Nearby
    nearby = journey.get_nearby_stops(location="Guindy")
    assert len(nearby) == 3

    # Alternatives
    alts = journey.get_alternatives(location="Guindy")
    assert len(alts) == 3

    # Apply
    app_req = ApplyJourneyRequest(from_loc="Tambaram", to_loc="T. Nagar", routeId=2)
    app_res = journey.apply_journey(app_req)
    assert app_res["success"] is True

def test_chat_endpoint():
    req = ChatRequest(
        session_id="smoke_test",
        message="What is the cheapest way to reach Tidel Park from Chromepet?",
        language="en"
    )
    res = chat.handle_chat(req)
    assert res.text
    assert res.card == "route" or res.routeCard is not None

def test_grievances_endpoints():
    req = GrievanceCreate(
        category="fare_overcharge",
        text="Bus 21G conductor charged extra. Phone: 9876543210 email: test@example.com",
        location="Guindy"
    )
    res = grievances.submit_grievance(req)
    assert "[PHONE_MASKED]" in res.text
    assert "[EMAIL_MASKED]" in res.text

    stats_res = grievances.get_grievance_stats()
    assert stats_res["totalGrievances"] > 0

def test_health_endpoints():
    h = health.get_health()
    assert h.status == "healthy"
    assert h.data is True
    assert h.unverified_fares is True

    asm = health.get_assumptions()
    assert len(asm["assumptions"]) >= 5
