"""
Script to update fare numbers in fares.json and set verified: true.

Usage:
  python update_fares.py [--ordinary 15] [--deluxe 35] [--suburban 10] [--metro 40] [--share 20] [--auto 50] [--feeder 10] [--verify]
"""

import os
import json
import argparse

FARES_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "fares.json")

def update_fares(ordinary=None, deluxe=None, suburban=None, metro=None, share=None, auto=None, feeder=None, verify=False):
    if not os.path.exists(FARES_FILE):
        raise FileNotFoundError(f"Fares file not found at {FARES_FILE}")

    with open(FARES_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)

    updates = {
        "ordinary": ordinary,
        "deluxe": deluxe,
        "suburban": suburban,
        "metro": metro,
        "share": share,
        "auto": auto,
        "feeder": feeder
    }

    for key, val in updates.items():
        if val is not None:
            data["fares"][key] = float(val) if isinstance(val, (int, float)) else int(val)
            if verify:
                data["metadata"][key]["verified"] = True
                data["metadata"][key]["source"] = "official"

    if verify:
        for k in data["metadata"]:
            data["metadata"][k]["verified"] = True
            data["metadata"][k]["source"] = "official"

    with open(FARES_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    print(f"Updated fares.json successfully. All verified: {verify}")

def main():
    parser = argparse.ArgumentParser(description="Update fares.json and verify flag")
    parser.add_argument("--ordinary", type=float, help="MTC Ordinary fare")
    parser.add_argument("--deluxe", type=float, help="MTC Deluxe fare")
    parser.add_argument("--suburban", type=float, help="Suburban train fare")
    parser.add_argument("--metro", type=float, help="Metro fare")
    parser.add_argument("--share", type=float, help="Share auto fare")
    parser.add_argument("--auto", type=float, help="Auto fare")
    parser.add_argument("--feeder", type=float, help="Feeder fare")
    parser.add_argument("--verify", action="store_true", help="Set verified=True on updated entries")
    args = parser.parse_args()

    update_fares(
        ordinary=args.ordinary,
        deluxe=args.deluxe,
        suburban=args.suburban,
        metro=args.metro,
        share=args.share,
        auto=args.auto,
        feeder=args.feeder,
        verify=args.verify
    )

if __name__ == "__main__":
    main()

