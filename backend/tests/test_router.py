"""
Tests for multimodal routing engine.
"""

import pytest
from app.engine.router import router_engine, sort_routes
from app.engine.fares import fare_engine
from app.models import Leg, RouteOption

PLACES = [
    "Chromepet",
    "Tidel Park",
    "Tambaram",
    "Guindy",
    "T. Nagar",
    "Avadi",
    "Central",
]

def test_plan_chromepet_to_tidel_park():
    res = router_engine.plan_routes("Chromepet", "Tidel Park", budget=50, trips=44)
    options = res["options"]
    assert len(options) >= 3

    # Check fares trace to fares.json
    f_ord = fare_engine.get_fare("ordinary")
    f_sub = fare_engine.get_fare("suburban")
    f_met = fare_engine.get_fare("metro")
    f_sha = fare_engine.get_fare("share")

    opt1 = next(o for o in options if o["id"] == 1)
    assert opt1["fare"] == f_ord
    assert opt1["legs"][0]["mode"] == "ordinary"
    assert opt1["badge"] == "Cheapest"

    opt2 = next(o for o in options if o["id"] == 2)
    assert opt2["fare"] == f_sub + f_ord
    assert opt2["legs"][0]["mode"] == "train"
    assert opt2["legs"][1]["mode"] == "ordinary"

    opt3 = next(o for o in options if o["id"] == 3)
    assert opt3["fare"] == f_met + f_sha
    assert opt3["badge"] == "Fastest"

    # Monthly costs
    for o in options:
        assert round(o["fare"] * 44, 2) == fare_engine.calculate_monthly(o["fare"], 44)

    # Savings computed
    assert res["savings"]["perMonth"] >= 0

def test_all_7_places_work_pairwise():
    for p1 in PLACES:
        for p2 in PLACES:
            res = router_engine.plan_routes(p1, p2)
            assert len(res["options"]) >= 1
            for opt in res["options"]:
                assert opt["fare"] >= 0
                assert opt["time"] >= 0
                assert len(opt["legs"]) >= 1

            # Alternatives test
            alts = router_engine.alternatives_for(p1, p2)
            assert len(alts) == 3

def test_sorting_by_preferences():
    res = router_engine.plan_routes("Chromepet", "Tidel Park", preferences=["fastest"])
    assert res["options"][0]["badge"] == "Fastest"

    res_cheap = router_engine.plan_routes("Chromepet", "Tidel Park", preferences=["cheapest"])
    assert res_cheap["options"][0]["badge"] == "Cheapest"

def test_four_specific_routes_pairwise_different():
    """Verify that Ramapuram -> Tidel Park, Chromepet -> Tidel Park, Tambaram -> T. Nagar, Avadi -> Central produce pairwise different results."""
    pairs = [
        ("Ramapuram", "Tidel Park"),
        ("Chromepet", "Tidel Park"),
        ("Tambaram", "T. Nagar"),
        ("Avadi", "Central")
    ]
    results = []
    for f, t in pairs:
        res = router_engine.plan_routes(f, t)
        assert len(res["options"]) >= 1
        summary = (res["options"][0]["fare"], res["options"][0]["time"], res["options"][0]["legs"][0]["from_stop"])
        results.append(summary)

    # Confirm all 4 results are distinct
    assert len(set(results)) == 4, f"Routes must be pairwise different: {results}"

def test_female_free_ordinary_bus_zero_fare():
    """Verify that for female passenger with free bus (Vidiyal Payanam), ordinary leg is ₹0 and total reflects it."""
    from app.models import TravellerProfile
    female_free = TravellerProfile(gender="female", busType="free")
    res_female = router_engine.plan_routes("Chromepet", "Tidel Park", traveller=female_free)

    opt1 = next(o for o in res_female["options"] if o["id"] == 1)
    assert opt1["fare"] == 0.0
    assert opt1["legs"][0]["fare"] == 0.0
    assert opt1["legs"][0]["women_free"] is True
    assert opt1["saving_vs_paid"] > 0.0

    male_paid = TravellerProfile(gender="male", busType="paid")
    res_male = router_engine.plan_routes("Chromepet", "Tidel Park", traveller=male_paid)
    opt1_m = next(o for o in res_male["options"] if o["id"] == 1)
    assert opt1_m["fare"] > 0.0


