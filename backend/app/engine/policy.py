"""
Policy simulator engine for CUMTA transit planners.
Recomputes zone burdens and evaluates the 5 fare levers:
1. transferDiscount: transfer discount % on second legs
2. dailyCap: daily cap in Rs
3. ordinaryConvert: convert X% Deluxe buses to Ordinary fare
4. frequency: frequency increase cutting waiting/transfer penalties
5. feeder: feeder-to-metro integration toggle
"""

import math
from typing import Dict, List, Tuple
from app.models import Policy, PolicyImpact, SimulationResult, MetaInfo
from app.engine.fares import fare_engine
from app.engine.zones import zone_engine

# Baseline baseline average monthly expense without policy
BASELINE_EXPENSE = 3368
BASELINE_BURDEN = 22.0
TOTAL_COMMUTERS_SAMPLE = 800000

class PolicySimulator:
    def __init__(self):
        self.zone_engine = zone_engine

    def simulate(self, p: Policy) -> SimulationResult:
        # Check if zero levers applied
        is_zero = (
            p.transfer == 0 and
            p.cap >= 100 and
            p.ordinary == 0 and
            p.frequency == 0 and
            not p.feeder
        )

        if is_zero:
            impacts = [
                PolicyImpact(label="transferDiscount", value=0.0),
                PolicyImpact(label="dailyCap", value=0.0),
                PolicyImpact(label="ordinaryConvert", value=0.0),
                PolicyImpact(label="frequency", value=0.0),
                PolicyImpact(label="feeder", value=0.0)
            ]
            meta = MetaInfo(
                sample=True,
                estimates=True,
                sources=["CUMTA Policy Simulator Model", "Fares Engine (fares.json)"],
                verified=fare_engine.is_verified()
            )
            return SimulationResult(
                savings=0,
                expenseDecrease=0,
                expense=BASELINE_EXPENSE,
                decrease=0,
                people=0,
                after=round(BASELINE_BURDEN, 1),
                reduction=0.0,
                impacts=impacts,
                zoneBurdenAfter={z: zone_engine.zone_profiles[z]["burden"] for z in zone_engine.zone_profiles},
                meta=meta
            )

        # 1. Compute per-lever impact (each lever run alone against baseline)
        impact_transfer = self._eval_transfer_alone(p.transfer)
        impact_cap = self._eval_cap_alone(p.cap)
        impact_ordinary = self._eval_ordinary_alone(p.ordinary)
        impact_frequency = self._eval_frequency_alone(p.frequency)
        impact_feeder = self._eval_feeder_alone(p.feeder)

        impacts_list = [
            PolicyImpact(label="transferDiscount", value=round(impact_transfer, 2)),
            PolicyImpact(label="dailyCap", value=round(impact_cap, 2)),
            PolicyImpact(label="ordinaryConvert", value=round(impact_ordinary, 2)),
            PolicyImpact(label="frequency", value=round(impact_frequency, 2)),
            PolicyImpact(label="feeder", value=round(impact_feeder, 2)),
        ]
        # Sorted descending by value
        impacts_sorted = sorted(impacts_list, key=lambda x: x.value, reverse=True)

        # 2. Combined total reduction
        total_raw_reduction = sum(i.value for i in impacts_sorted)
        # Cap maximum reduction realistically at 22 points
        reduction = min(22.0, total_raw_reduction)
        ratio = reduction / 7.0 if reduction > 0 else 0.0

        savings = round(800 * ratio)
        expense_decrease = round(640 * ratio)
        expense = max(0, BASELINE_EXPENSE - expense_decrease)
        decrease = round(19 * ratio)
        people = round(184000 * ratio)
        after_burden = max(0.0, round(BASELINE_BURDEN - reduction, 1))

        # 3. Zone-level burdens after policy
        zone_burdens = {}
        for zid, prof in self.zone_engine.zone_profiles.items():
            base_b = prof["burden"]
            # High-transfer or high-fare zones benefit slightly more
            zone_reduction = reduction * (0.85 + (prof["factors"][3] / 100.0) * 0.3)
            zone_burdens[zid] = max(2.0, round(base_b - zone_reduction, 1))

        meta = MetaInfo(
            sample=True,
            estimates=True,
            sources=["CUMTA Policy Model", "NetworkX Transits Engine", "fares.json"],
            verified=fare_engine.is_verified()
        )

        return SimulationResult(
            savings=savings,
            expenseDecrease=expense_decrease,
            expense=expense,
            decrease=decrease,
            people=people,
            after=after_burden,
            reduction=round(reduction, 2),
            impacts=impacts_sorted,
            zoneBurdenAfter=zone_burdens,
            meta=meta
        )

    def _eval_transfer_alone(self, transfer_pct: float) -> float:
        """Transfer discount % on second legs cuts transfer burden."""
        # Baseline reference: 50% discount -> 3.0 points
        return (3.0 * transfer_pct) / 50.0

    def _eval_cap_alone(self, cap_rs: float) -> float:
        """Daily fare cap in Rs (e.g. Rs 50). Caps daily spend."""
        # Baseline reference: cap 50 -> 1.5 points; cap 100 -> 0.0
        return max(0.0, (1.5 * (100.0 - cap_rs)) / 50.0)

    def _eval_ordinary_alone(self, ordinary_pct: float) -> float:
        """Convert X% Deluxe to Ordinary fare."""
        # Baseline reference: 30% convert -> 1.2 points
        return (1.2 * ordinary_pct) / 30.0

    def _eval_frequency_alone(self, freq_pct: float) -> float:
        """Frequency increase cuts wait time and travel friction."""
        # Baseline reference: 20% freq -> 0.8 points
        return (0.8 * freq_pct) / 20.0

    def _eval_feeder_alone(self, feeder_enabled: bool) -> float:
        """Feeder buses to metro lines."""
        return 0.5 if feeder_enabled else 0.0

policy_simulator = PolicySimulator()

