"""
Tests for policy simulator engine.
"""

import pytest
from app.engine.policy import policy_simulator, Policy

def test_zero_levers_no_change():
    zero_policy = Policy(
        transfer=0,
        cap=100,
        ordinary=0,
        frequency=0,
        feeder=False
    )
    res = policy_simulator.simulate(zero_policy)
    assert res.savings == 0
    assert res.reduction == 0.0
    assert res.after == 22.0
    assert res.expenseDecrease == 0
    assert res.people == 0
    for imp in res.impacts:
        assert imp.value == 0.0

def test_monotonicity_stronger_levers():
    baseline = Policy(transfer=0, cap=100, ordinary=0, frequency=0, feeder=False)
    p1 = Policy(transfer=50, cap=100, ordinary=0, frequency=0, feeder=False)
    p2 = Policy(transfer=100, cap=100, ordinary=0, frequency=0, feeder=False)
    p_full = Policy(transfer=100, cap=50, ordinary=50, frequency=30, feeder=True)

    r_base = policy_simulator.simulate(baseline)
    r_p1 = policy_simulator.simulate(p1)
    r_p2 = policy_simulator.simulate(p2)
    r_full = policy_simulator.simulate(p_full)

    # Higher transfer discount never increases burden
    assert r_p1.after <= r_base.after
    assert r_p2.after <= r_p1.after
    assert r_full.after <= r_p2.after

    assert r_full.savings >= r_p2.savings >= r_p1.savings >= 0

def test_impacts_sorted_descending():
    policy = Policy(transfer=50, cap=50, ordinary=30, frequency=20, feeder=True)
    res = policy_simulator.simulate(policy)
    values = [imp.value for imp in res.impacts]
    assert values == sorted(values, reverse=True)

    expected_labels = {"transferDiscount", "dailyCap", "ordinaryConvert", "frequency", "feeder"}
    assert set(imp.label for imp in res.impacts) == expected_labels

