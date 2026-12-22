"""
Fare consistency and integrity checker.
Ensures:
1. Fares are non-decreasing with distance/stage
2. No negative values
3. No missing stages/slabs
4. Source file references and verification flags are consistent
"""

import os
import json
import sys

FARES_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "fares.json")

def check_fares():
    print(f"Checking fare file at: {FARES_FILE}")
    if not os.path.exists(FARES_FILE):
        print(f"ERROR: Fare file does not exist: {FARES_FILE}")
        return False

    with open(FARES_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)

    errors = []
    warnings = []

    # 1. Check MTC Stage-wise fares
    mtc = data.get("mtc", {})
    for bus_type in ["ordinary", "express", "deluxe", "small"]:
        if bus_type not in mtc:
            errors.append(f"MTC bus type missing: {bus_type}")
            continue

        stages = mtc[bus_type].get("stages", [])
        if not stages:
            errors.append(f"MTC {bus_type} has no stages defined")
            continue

        if len(stages) != 30:
            warnings.append(f"MTC {bus_type} has {len(stages)} stages instead of expected 30")

        # Non-decreasing, non-negative
        for i in range(len(stages)):
            val = stages[i]
            if val < 0:
                errors.append(f"MTC {bus_type} Stage {i+1} has negative fare: {val}")
            if i > 0 and val < stages[i-1]:
                errors.append(f"MTC {bus_type} Stage {i+1} ({val}) is lower than Stage {i} ({stages[i-1]}) - not non-decreasing")

        # Min and max fare consistency
        min_fare = mtc[bus_type].get("min_fare", 0)
        max_fare = mtc[bus_type].get("max_fare", 0)
        if min_fare != stages[0]:
            errors.append(f"MTC {bus_type} min_fare ({min_fare}) does not match Stage 1 ({stages[0]})")
        if max_fare != stages[-1]:
            errors.append(f"MTC {bus_type} max_fare ({max_fare}) does not match final Stage ({stages[-1]})")

        # Verification check
        is_verified = mtc[bus_type].get("verified", False)
        src = mtc[bus_type].get("source_file")
        if is_verified and not src:
            errors.append(f"MTC {bus_type} is marked verified:true but missing source_file")

    # 2. Check CMRL Slabs
    cmrl = data.get("cmrl", {})
    slabs = cmrl.get("slabs", [])
    if not slabs:
        errors.append("CMRL has no slabs defined")
    else:
        for i in range(len(slabs)):
            val = slabs[i]
            if val < 0:
                errors.append(f"CMRL slab {i+1} has negative fare: {val}")
            if i > 0 and val < slabs[i-1]:
                errors.append(f"CMRL slab {i+1} ({val}) is lower than slab {i} ({slabs[i-1]})")

    # 3. Check Suburban
    suburban = data.get("suburban", {})
    sub_slabs = suburban.get("slabs", [])
    for i, s in enumerate(sub_slabs):
        if s["fare"] < 0:
            errors.append(f"Suburban slab {i} has negative fare")
        if i > 0 and s["fare"] < sub_slabs[i-1]["fare"]:
            errors.append(f"Suburban slab {i} fare is decreasing")

    # 4. Check Flat/Representative fares
    fares = data.get("fares", {})
    for k, v in fares.items():
        if v < 0:
            errors.append(f"Representative fare for {k} is negative: {v}")

    print("\n--- FARE INTEGRITY AUDIT RESULTS ---")
    if errors:
        print(f"FAILED: Found {len(errors)} error(s):")
        for e in errors:
            print(f"  [ERROR] {e}")
        return False
    else:
        print("PASSED: All fares are strictly non-negative, non-decreasing, and consistent!")
        if warnings:
            for w in warnings:
                print(f"  [WARN] {w}")
        return True

if __name__ == "__main__":
    success = check_fares()
    sys.exit(0 if success else 1)

