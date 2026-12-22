"""
Tests for zone and ward cost burdens and filters.
"""

import pytest
from app.engine.zones import zone_engine

def test_all_280_zones_loaded():
    assert len(zone_engine.zone_profiles) == 280
    for zid, prof in zone_engine.zone_profiles.items():
        assert prof["unit"] == "zone"
        assert len(prof["factors"]) == 4
        assert sum(prof["factors"]) == 100
        assert prof["burden"] > 0
        assert prof["spend"] > 0
        assert prof["reason"] in ["High fares", "Long travel time", "No metro access", "Many transfers"]

def test_filter_monotonicity_income():
    w_all = zone_engine.get_wards(income="All").wards[0]
    w_low = zone_engine.get_wards(income="Low").wards[0]
    w_mid = zone_engine.get_wards(income="Middle").wards[0]

    # For any given ward ID, Low income increases burden, Middle decreases burden
    ward_id = 160
    w_base = zone_engine.get_ward_by_id(ward_id)
    adj_all = zone_engine.adjust_ward(w_base, "All", ["ordinary", "deluxe", "metro", "train", "share", "auto"])
    adj_low = zone_engine.adjust_ward(w_base, "Low", ["ordinary", "deluxe", "metro", "train", "share", "auto"])
    adj_mid = zone_engine.adjust_ward(w_base, "Middle", ["ordinary", "deluxe", "metro", "train", "share", "auto"])

    assert adj_low.burden > adj_all.burden
    assert adj_mid.burden < adj_all.burden

def test_geojson_export():
    geojson = zone_engine.get_map_zones_geojson()
    assert geojson["type"] == "FeatureCollection"
    assert len(geojson["features"]) == 280
    f0 = geojson["features"][0]
    assert "burden" in f0["properties"]
    assert f0["properties"]["unit"] == "zone"

def test_slider_monotonicity_trips_and_income_multipliers():
    """Verify that moving sliders changes high-burden zones monotonically."""
    # More trips -> higher or equal burden
    res_trips_22 = zone_engine.get_wards(trips=22)
    res_trips_44 = zone_engine.get_wards(trips=44)
    res_trips_66 = zone_engine.get_wards(trips=66)

    avg_b_22 = sum(w.burden for w in res_trips_22.wards) / len(res_trips_22.wards)
    avg_b_44 = sum(w.burden for w in res_trips_44.wards) / len(res_trips_44.wards)
    avg_b_66 = sum(w.burden for w in res_trips_66.wards) / len(res_trips_66.wards)

    assert avg_b_22 < avg_b_44 < avg_b_66

    # Higher income multiplier -> lower average burden
    res_inc_low = zone_engine.get_wards(income_multiplier=0.6)
    res_inc_norm = zone_engine.get_wards(income_multiplier=1.0)
    res_inc_high = zone_engine.get_wards(income_multiplier=1.4)

    avg_inc_low = sum(w.burden for w in res_inc_low.wards) / len(res_inc_low.wards)
    avg_inc_norm = sum(w.burden for w in res_inc_norm.wards) / len(res_inc_norm.wards)
    avg_inc_high = sum(w.burden for w in res_inc_high.wards) / len(res_inc_high.wards)

    assert avg_inc_low > avg_inc_norm > avg_inc_high


