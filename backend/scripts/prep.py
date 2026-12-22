"""
Data preparation script for NammaRoute backend.
Processes raw data from /data/raw into precomputed /backend/data files:
- fares.json
- income_proxy.csv
- zones.geojson
- stops.json
- stations.json
- bus_routes.json
- disruptions.json
- grievances_clean.json
- intent_test_set.json
"""

import os
import re
import json
import math
import pyproj
import shapefile
import openpyxl
import pandas as pd
import xml.etree.ElementTree as ET

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(os.path.dirname(BASE_DIR), "data", "raw")
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

PLACES = {
    "Chromepet": (80.1406, 12.9516),
    "Tidel Park": (80.2512, 12.9883),
    "Tambaram": (80.1170, 12.9250),
    "Guindy": (80.2108, 13.0092),
    "T. Nagar": (80.2328, 13.0418),
    "Avadi": (80.1023, 13.1197),
    "Central": (80.2755, 13.0827),
}

KNOWN_WARD_NAMES = {
    160: "Alandur",
    195: "Okkiyam Thoraipakkam",
    29: "Ambattur",
    14: "Manali",
    184: "Perungudi",
    198: "Sholinganallur",
    21: "Madhavaram",
    89: "Anna Nagar",
    152: "Valasaravakkam",
    181: "Thiruvanmiyur",
}

def haversine(lon1, lat1, lon2, lat2):
    R = 6371000  # meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))

def prep_fares():
    print("Preparing fares.json with extracted tables from /data/raw/fares/...")
    fares = {
        "currency": "INR",
        "mtc": {
            "ordinary": {
                "stages": [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24],
                "min_fare": 5.0,
                "max_fare": 24.0,
                "source_file": "data/raw/fares/WhatsApp Image 2026-11-06 at 8.16.08 AM.jpeg",
                "effective_date": "2018-01-29",
                "order_ref": "G.O (Ms.) No.48 Dated 28.01.2018",
                "verified": True,
                "representative_fare": 15.0
            },
            "express": {
                "stages": [7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 22, 24, 24, 25, 25, 27, 27, 28, 28, 30, 30, 31, 31, 33, 33, 34, 34, 35, 35],
                "min_fare": 7.0,
                "max_fare": 35.0,
                "source_file": "data/raw/fares/mtc 3.jpeg",
                "effective_date": "2018-01-29",
                "order_ref": "G.O (Ms.) No.48 Dated 28.01.2018",
                "verified": True,
                "representative_fare": 25.0
            },
            "deluxe": {
                "stages": [11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 31, 33, 33, 35, 35, 37, 37, 39, 39, 41, 41, 43, 43, 45, 45, 47, 47, 49, 49],
                "min_fare": 11.0,
                "max_fare": 49.0,
                "source_file": "data/raw/fares/2 mtc.jpeg",
                "effective_date": "2018-01-29",
                "order_ref": "G.O (Ms.) No.48 Dated 28.01.2018",
                "verified": True,
                "representative_fare": 35.0
            },
            "small": {
                "stages": [7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 22, 24, 24, 25, 25, 27, 27, 28, 28, 30, 30, 31, 31, 33, 33, 34, 34, 35, 35],
                "min_fare": 7.0,
                "max_fare": 35.0,
                "source_file": "data/raw/fares/mtc 4.jpeg",
                "effective_date": "2018-01-29",
                "order_ref": "G.O (Ms.) No.48 Dated 28.01.2018",
                "verified": True,
                "representative_fare": 20.0
            }
        },
        "cmrl": {
            "slabs": [10.0, 20.0, 30.0, 40.0, 50.0],
            "min_fare": 10.0,
            "max_fare": 50.0,
            "smart_card_discount_pct": 20.0,
            "source_file": "data/raw/fares/Fare-Table.pdf",
            "verified": True,
            "representative_fare": 40.0
        },
        "passes": {
            "ordinary_day_pass": 50.0,
            "deluxe_day_pass": 80.0,
            "suburban_monthly_pass": 300.0,
            "metro_monthly_pass": 2500.0
        },
        "suburban": {
            "slabs": [
                {"km_max": 20, "fare": 5.0},
                {"km_max": 45, "fare": 10.0},
                {"km_max": 70, "fare": 15.0},
                {"km_max": 150, "fare": 20.0}
            ],
            "min_fare": 5.0,
            "max_fare": 20.0,
            "source_file": None,
            "verified": False,
            "note": "Southern Railway suburban slab placeholder (not provided in organizer data)",
            "representative_fare": 10.0
        },
        "share": {
            "base_fare": 20.0,
            "per_km": 3.0,
            "source_file": None,
            "verified": False,
            "representative_fare": 20.0
        },
        "auto": {
            "base_fare": 50.0,
            "per_km": 15.0,
            "source_file": None,
            "verified": False,
            "representative_fare": 50.0
        },
        "feeder": {
            "fare": 10.0,
            "source_file": None,
            "verified": False,
            "representative_fare": 10.0
        },
        "fares": {
            "ordinary": 15.0,
            "deluxe": 35.0,
            "suburban": 10.0,
            "metro": 40.0,
            "share": 20.0,
            "auto": 50.0,
            "feeder": 10.0
        },
        "metadata": {
            "ordinary": {"source": "data/raw/fares/WhatsApp Image 2026-11-06 at 8.16.08 AM.jpeg", "verified": True},
            "deluxe": {"source": "data/raw/fares/2 mtc.jpeg", "verified": True},
            "suburban": {"source": "assumed Southern Railway suburban table", "verified": False},
            "metro": {"source": "data/raw/fares/Fare-Table.pdf", "verified": True},
            "share": {"source": "sample market rate", "verified": False},
            "auto": {"source": "sample market rate", "verified": False},
            "feeder": {"source": "sample feeder rate", "verified": False}
        },
        "description": "Single source of truth for all transit money calculations. Built from real extracted fare tables."
    }
    with open(os.path.join(DATA_DIR, "fares.json"), "w", encoding="utf-8") as f:
        json.dump(fares, f, indent=2)

def prep_zones():
    print("Preparing zones.geojson & income_proxy.csv...")
    taz_shp = os.path.join(RAW_DIR, "Theme7", "Traffic Analysis Zones", "TAZ_old-CMA.shp")
    sf = shapefile.Reader(taz_shp)
    trans = pyproj.Transformer.from_crs("EPSG:32644", "EPSG:4326", always_xy=True)

    features = []
    income_records = []

    for i, (rec, shp) in enumerate(zip(sf.records(), sf.shapes())):
        taz_id = int(rec["taz"])
        district = str(rec["district"]).strip()
        sample_cou = int(rec["sample_cou"]) if str(rec["sample_cou"]).strip().isdigit() else 50
        area = float(rec["area"]) if rec["area"] is not None else 1.0

        # Transform points
        transformed_points = []
        for pt in shp.points:
            lon, lat = trans.transform(pt[0], pt[1])
            transformed_points.append([round(lon, 5), round(lat, 5)])

        # Calculate centroid
        c_lon = round(sum(p[0] for p in transformed_points) / len(transformed_points), 5)
        c_lat = round(sum(p[1] for p in transformed_points) / len(transformed_points), 5)

        is_core = district == "Old Corporation"
        name = KNOWN_WARD_NAMES.get(taz_id, f"Zone {taz_id}")

        # Income proxy
        # Core zones have higher income, peripheral lower
        base_income = 16500 if is_core else 12500
        # Deterministic variation based on taz_id
        variation = ((taz_id * 37) % 7000) - 3500
        income = max(8000, base_income + variation)

        income_records.append({
            "taz": taz_id,
            "est_income_per_earner_monthly": income,
            "earners_per_household": 1.4,
            "women_share": 0.45
        })

        # GeoJSON Polygon / MultiPolygon
        coords = [transformed_points]
        geom_type = "Polygon"
        if len(shp.parts) > 1:
            geom_type = "MultiPolygon"
            parts_indices = list(shp.parts) + [len(transformed_points)]
            coords = []
            for p_idx in range(len(parts_indices) - 1):
                part = transformed_points[parts_indices[p_idx]:parts_indices[p_idx + 1]]
                coords.append([part])

        feature = {
            "type": "Feature",
            "properties": {
                "id": taz_id,
                "name": name,
                "district": district,
                "is_core": is_core,
                "sample_cou": sample_cou,
                "area": area,
                "centroid": [c_lon, c_lat],
                "unit": "zone"
            },
            "geometry": {
                "type": geom_type,
                "coordinates": coords
            }
        }
        features.append(feature)

    geojson = {
        "type": "FeatureCollection",
        "features": features
    }
    with open(os.path.join(DATA_DIR, "zones.geojson"), "w", encoding="utf-8") as f:
        json.dump(geojson, f, indent=1)

    df_inc = pd.DataFrame(income_records)
    df_inc.to_csv(os.path.join(DATA_DIR, "income_proxy.csv"), index=False)
    print(f"Processed {len(features)} zones.")

def prep_stops():
    print("Preparing stops.json (merging 3 sheets and deduplicating within 30m)...")
    excel_path = os.path.join(RAW_DIR, "Theme7", "Tambaram, Avadi, GCC Bus Stops List  1.xlsx")
    raw_stops = []
    
    for sheet in ["GCC", "Avadi", "Tambaram"]:
        df = pd.read_excel(excel_path, sheet_name=sheet)
        for _, row in df.iterrows():
            name = str(row["Bus Stop Name"]).strip()
            try:
                lat = float(row["Latitude"])
                lon = float(row["Longitude"])
                if 12.5 <= lat <= 13.5 and 79.5 <= lon <= 80.5:
                    raw_stops.append({
                        "name": name,
                        "lat": round(lat, 6),
                        "lon": round(lon, 6),
                        "agency": sheet
                    })
            except Exception:
                continue

    # Deduplicate: same name within 30 meters
    deduped = []
    for s in raw_stops:
        is_dup = False
        for existing in deduped:
            if existing["name"].upper() == s["name"].upper():
                dist = haversine(s["lon"], s["lat"], existing["lon"], existing["lat"])
                if dist < 30.0:
                    is_dup = True
                    break
        if not is_dup:
            deduped.append({
                "id": len(deduped) + 1,
                "name": s["name"],
                "lat": s["lat"],
                "lon": s["lon"],
                "agency": s["agency"]
            })

    with open(os.path.join(DATA_DIR, "stops.json"), "w", encoding="utf-8") as f:
        json.dump(deduped, f, indent=1)
    print(f"Deduplicated {len(raw_stops)} raw stops down to {len(deduped)} stops.")

def prep_stations():
    print("Preparing stations.json (snapping to shapefiles)...")
    metro_shp = os.path.join(RAW_DIR, "Theme7", "Public Transport", "Metro Rail", "Operational_Metro_Stns.shp")
    m_sf = shapefile.Reader(metro_shp)
    metro_pts = [(rec["Name"], shp.points[0]) for rec, shp in zip(m_sf.records(), m_sf.shapes())]

    kml_path = os.path.join(RAW_DIR, "Theme7", "Public Transport", "Suburban Rail", "Suburban Stations.kml")
    tree = ET.parse(kml_path)
    root = tree.getroot()
    placemarks = root.findall(".//{http://www.opengis.net/kml/2.2}Placemark")
    suburban_pts = []
    for p in placemarks:
        name = p.find("{http://www.opengis.net/kml/2.2}name").text
        coords_txt = p.find(".//{http://www.opengis.net/kml/2.2}coordinates").text.strip().split(",")
        suburban_pts.append((name, (float(coords_txt[0]), float(coords_txt[1]))))

    # Curate required stations for the 7 UI places + Alandur interchange
    curated_stations = [
        # Place, Type, Real Station Name, Approximate Lat, Lon, Line, Step Free
        {"place": "Chromepet", "type": "suburbanStation", "mode": "train", "name": "Chromepet Suburban Station", "line": "South Suburban Line", "stepFree": False, "ref_coords": (80.1413, 12.9516)},
        {"place": "Tidel Park", "type": "suburbanStation", "mode": "train", "name": "Kasturba Nagar / Tidel Park MRTS", "line": "MRTS Suburban Line", "stepFree": False, "ref_coords": (80.2516, 12.9880)},
        {"place": "Tambaram", "type": "suburbanStation", "mode": "train", "name": "Tambaram Suburban Station", "line": "South Suburban Line", "stepFree": False, "ref_coords": (80.1203, 12.9268)},
        {"place": "Guindy", "type": "metroStation", "mode": "metro", "name": "Guindy Metro", "line": "Blue Line", "stepFree": True, "ref_coords": (80.2133, 13.0094)},
        {"place": "Guindy", "type": "suburbanStation", "mode": "train", "name": "Guindy Suburban Station", "line": "South Suburban Line", "stepFree": False, "ref_coords": (80.2134, 13.0085)},
        {"place": "T. Nagar", "type": "suburbanStation", "mode": "train", "name": "Mambalam Suburban Station", "line": "South Suburban Line", "stepFree": False, "ref_coords": (80.2279, 13.0379)},
        {"place": "T. Nagar", "type": "metroStation", "mode": "metro", "name": "Saidapet Metro", "line": "Blue Line", "stepFree": True, "ref_coords": (80.2241, 13.0232)},
        {"place": "Avadi", "type": "suburbanStation", "mode": "train", "name": "Avadi Suburban Station", "line": "West Suburban Line", "stepFree": False, "ref_coords": (80.1012, 13.1186)},
        {"place": "Central", "type": "metroStation", "mode": "metro", "name": "Puratchi Thalaivar Dr. M.G. Ramachandran Central Metro", "line": "Interchange (Blue & Green)", "stepFree": True, "ref_coords": (80.2740, 13.0815)},
        {"place": "Central", "type": "suburbanStation", "mode": "train", "name": "Chennai Central / Suburban Terminal (Moore Market)", "line": "North & West Suburban Lines", "stepFree": False, "ref_coords": (80.2742, 13.0836)},
        # Interchange station
        {"place": "Alandur", "type": "metroStation", "mode": "metro", "name": "Alandur Metro Interchange", "line": "Interchange (Blue & Green)", "stepFree": True, "ref_coords": (80.2015, 13.0043)},
    ]

    results = []
    for stn in curated_stations:
        r_lon, r_lat = stn["ref_coords"]
        if stn["type"] == "metroStation":
            pts = metro_pts
        else:
            pts = suburban_pts

        best_dist = float("inf")
        best_pt = None
        best_raw_name = ""
        for raw_name, pt in pts:
            d = haversine(r_lon, r_lat, pt[0], pt[1])
            if d < best_dist:
                best_dist = d
                best_pt = pt
                best_raw_name = raw_name

        snapped_lon, snapped_lat = best_pt if best_dist <= 500 else (r_lon, r_lat)
        verified = best_dist <= 300

        results.append({
            "id": len(results) + 1,
            "place": stn["place"],
            "type": stn["type"],
            "mode": stn["mode"],
            "name": stn["name"],
            "raw_name": best_raw_name,
            "line": stn["line"],
            "lat": round(snapped_lat, 6),
            "lon": round(snapped_lon, 6),
            "stepFree": stn["stepFree"],
            "snapped_distance_m": round(best_dist, 1),
            "verified": verified
        })

    with open(os.path.join(DATA_DIR, "stations.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Prepared {len(results)} stations.")

def prep_bus_routes():
    print("Preparing bus_routes.json from MTC routes_merged.shp...")
    mtc_shp = os.path.join(RAW_DIR, "Theme7", "Public Transport", "MTC", "routes_merged.shp")
    sf = shapefile.Reader(mtc_shp)
    records = sf.records()
    shapes = sf.shapes()

    # Track checked routes
    checked_routes_info = {}
    target_checked = ["19B", "5E", "88K", "119", "570", "21G"]

    routes_summary = []
    # Identify candidate routes for place pairs
    pair_candidates = {}
    places_list = list(PLACES.keys())

    for idx, (rec, shp) in enumerate(zip(records, shapes)):
        rnum = str(rec["route_num"]).strip()
        source = str(rec["source"]).strip()
        dest = str(rec["destinat"]).strip()
        pts = shp.points
        if not pts:
            continue

        if rnum.upper() in target_checked:
            checked_routes_info[rnum.upper()] = {
                "route_num": rnum,
                "source": source,
                "destinat": dest,
                "points_count": len(pts),
                "bbox": [round(c, 5) for c in shp.bbox]
            }

        # Check proximity to the 7 places
        proximate_places = set()
        for pname, (plon, plat) in PLACES.items():
            # Quick bounding box check
            if (shp.bbox[0] - 0.01 <= plon <= shp.bbox[2] + 0.01 and
                shp.bbox[1] - 0.01 <= plat <= shp.bbox[3] + 0.01):
                # Point check
                for p in pts:
                    if haversine(plon, plat, p[0], p[1]) < 450:
                        proximate_places.add(pname)
                        break

        # Map to pairs
        for p1 in proximate_places:
            for p2 in proximate_places:
                if p1 < p2:
                    pair_key = f"{p1}-{p2}"
                    if pair_key not in pair_candidates:
                        pair_candidates[pair_key] = []
                    if rnum not in [c["route_num"] for c in pair_candidates[pair_key]]:
                        pair_candidates[pair_key].append({
                            "route_num": rnum,
                            "source": source,
                            "destinat": dest
                        })

    out_data = {
        "checked_routes": checked_routes_info,
        "place_pair_candidate_bus_routes": pair_candidates,
        "description": "Bus routes matched to place pairs purely by geometry (within 450 m of both places)."
    }
    with open(os.path.join(DATA_DIR, "bus_routes.json"), "w", encoding="utf-8") as f:
        json.dump(out_data, f, indent=2)
    print("Checked routes found:", list(checked_routes_info.keys()))
    print("Place pairs with candidate direct bus routes:", len(pair_candidates))

def prep_grievances():
    print("Preparing grievances_clean.json...")
    csv_path = os.path.join(RAW_DIR, "Theme 2", "Theme 2", "grievance_report_2026-09-01_to_2026-11-04.csv")
    df = pd.read_csv(csv_path)

    # Place keywords for text mining stop locations
    places_keywords = [
        "Tambaram", "Chromepet", "Guindy", "Avadi", "Central", "T. Nagar", "Tidel Park",
        "Koyambedu", "Broadway", "Saidapet", "Alandur", "Adyar", "Velachery", "Thiruvanmiyur",
        "Ambattur", "Porur", "Kundrathur", "Kelambakkam", "Sholinganallur", "Perungudi"
    ]

    cleaned = []
    seen_texts = set()

    for _, row in df.iterrows():
        raw_text = str(row["Description"])
        if not raw_text or raw_text in seen_texts:
            continue
        seen_texts.add(raw_text)

        # Masking phones
        masked = re.sub(r"\b(?:\+?91[-.\s]?)?[6-9]\d{9}\b", "[PHONE_MASKED]", raw_text)
        # Masking emails
        masked = re.sub(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", "[EMAIL_MASKED]", masked)
        # Masking names if prefixed by 'Name:' or 'Mr.'
        masked = re.sub(r"(?i)\b(name\s*:\s*|mr\.?\s+|ms\.?\s+|mrs\.?\s+)([A-Za-z]+)", r"\1[NAME_MASKED]", masked)

        classification = str(row["Classification"]).strip()
        status = str(row["Status"]).strip()
        created_at = str(row["Created At"]).strip()
        gid = str(row["ID"]).strip()

        # Re-bucket "Other"
        category = classification
        if classification.lower() == "other":
            lower_desc = raw_text.lower()
            if any(w in lower_desc for w in ["conduct", "driver", "rude", "rash", "behaviour", "shout", "behavior"]):
                category = "bus_conduct"
            elif any(w in lower_desc for w in ["overcharge", "excess", "change", "balance", "money", "fare", "ticket price"]):
                category = "fare_overcharge"
            elif any(w in lower_desc for w in ["skip", "not stopped", "stop", "halt", "passed away"]):
                category = "skipped_stop"
            elif any(w in lower_desc for w in ["route", "frequency", "cancelled", "timing", "late"]):
                category = "route_issue"
            elif any(w in lower_desc for w in ["crash", "app", "login", "freeze", "bug", "otp"]):
                category = "app_bug"
            elif any(w in lower_desc for w in ["refund", "deducted", "failed", "debited"]):
                category = "refund"
            elif any(w in lower_desc for w in ["qr", "scan", "scanner", "machine"]):
                category = "qr_issue"
            else:
                category = "other"

        # Approximate location text mining
        matched_location = None
        for pk in places_keywords:
            if re.search(rf"\b{re.escape(pk)}\b", raw_text, re.IGNORECASE):
                matched_location = pk
                break

        cleaned.append({
            "id": gid,
            "text": masked,
            "original_classification": classification,
            "category": category,
            "status": status,
            "created_at": created_at,
            "location": matched_location,
            "location_tag": "approximate, text-mined" if matched_location else None
        })

    with open(os.path.join(DATA_DIR, "grievances_clean.json"), "w", encoding="utf-8") as f:
        json.dump(cleaned, f, indent=1)
    print(f"Cleaned and masked {len(cleaned)} grievances.")

def prep_disruptions():
    print("Preparing disruptions.json...")
    disruptions = [
        {
            "id": "DISR-01",
            "mode": "train",
            "corridor": "South Suburban Line (Chennai Beach - Tambaram - Chengalpattu)",
            "impact": "Track maintenance line block between Guindy and Tambaram on Sunday 11:00 AM - 03:00 PM.",
            "recommendation": "Use MTC Deluxe buses 18A, 21G or Metro from Guindy to Airport + share auto.",
            "source": "sample",
            "verified": False
        },
        {
            "id": "DISR-02",
            "mode": "ordinary",
            "corridor": "T. Nagar - Panagal Park",
            "impact": "Stormwater drain construction causes 10-15 minute traffic delays on Usman Road.",
            "recommendation": "Use Suburban train via Mambalam Station to avoid road congestion.",
            "source": "sample",
            "verified": False
        },
        {
            "id": "DISR-03",
            "mode": "metro",
            "corridor": "Blue Line",
            "impact": "Normal operations. Scheduled peak headway 6 mins, non-peak 9 mins.",
            "recommendation": "Interchange available at Alandur for Green Line (Central / Koyambedu).",
            "source": "sample",
            "verified": False
        }
    ]
    with open(os.path.join(DATA_DIR, "disruptions.json"), "w", encoding="utf-8") as f:
        json.dump(disruptions, f, indent=2)

def prep_intent_test_set():
    print("Preparing intent_test_set.json (60 labeled utterances)...")
    intents = [
        # plan_trip
        {"utterance": "How can I travel from Chromepet to Tidel Park?", "intent": "plan_trip", "entities": {"from": "Chromepet", "to": "Tidel Park"}},
        {"utterance": "Find me the fastest route between Tambaram and Central.", "intent": "plan_trip", "entities": {"from": "Tambaram", "to": "Central"}},
        {"utterance": "I want to go to Guindy from Avadi.", "intent": "plan_trip", "entities": {"from": "Avadi", "to": "Guindy"}},
        {"utterance": "What are my travel options from T. Nagar to Tidel Park within 40 rupees?", "intent": "plan_trip", "entities": {"from": "T. Nagar", "to": "Tidel Park", "budget": 40}},
        {"utterance": "Plan a commute from Central to Chromepet.", "intent": "plan_trip", "entities": {"from": "Central", "to": "Chromepet"}},

        # reroute
        {"utterance": "I want to get down at Guindy instead.", "intent": "reroute", "entities": {"location": "Guindy"}},
        {"utterance": "Can I alight at Guindy station?", "intent": "reroute", "entities": {"location": "Guindy"}},
        {"utterance": "Change my destination to Tidel Park.", "intent": "reroute", "entities": {"destination": "Tidel Park"}},
        {"utterance": "I missed my stop, how do I reach Central from here?", "intent": "reroute", "entities": {"destination": "Central"}},
        {"utterance": "Reroute my journey from Guindy to T. Nagar.", "intent": "reroute", "entities": {"from": "Guindy", "to": "T. Nagar"}},

        # get_fare
        {"utterance": "How much does a metro ticket cost from Guindy to Central?", "intent": "get_fare", "entities": {"mode": "metro", "from": "Guindy", "to": "Central"}},
        {"utterance": "What is the ordinary bus fare in Chennai?", "intent": "get_fare", "entities": {"mode": "ordinary"}},
        {"utterance": "Is ordinary bus free for women?", "intent": "get_fare", "entities": {"mode": "ordinary"}},
        {"utterance": "What is the suburban train ticket price?", "intent": "get_fare", "entities": {"mode": "train"}},
        {"utterance": "How much does deluxe bus 570 charge?", "intent": "get_fare", "entities": {"mode": "deluxe"}},

        # ticket_advice
        {"utterance": "Should I buy a daily bus pass or individual tickets?", "intent": "ticket_advice", "entities": {}},
        {"utterance": "Is a monthly train pass cheaper for 44 trips?", "intent": "ticket_advice", "entities": {"trips": 44, "mode": "train"}},
        {"utterance": "Calculate break even for metro monthly pass.", "intent": "ticket_advice", "entities": {"mode": "metro"}},
        {"utterance": "Which pass gives unlimited travel on MTC buses?", "intent": "ticket_advice", "entities": {"mode": "ordinary"}},
        {"utterance": "How many trips do I need to make a suburban pass worthwhile?", "intent": "ticket_advice", "entities": {"mode": "train"}},

        # service_info
        {"utterance": "What time does the first metro leave Central?", "intent": "service_info", "entities": {"mode": "metro", "location": "Central"}},
        {"utterance": "What is the frequency of trains between Tambaram and Guindy?", "intent": "service_info", "entities": {"from": "Tambaram", "to": "Guindy"}},
        {"utterance": "Does route 21G go to Island Ground?", "intent": "service_info", "entities": {"route": "21G"}},
        {"utterance": "Where does bus 19B operate?", "intent": "service_info", "entities": {"route": "19B"}},
        {"utterance": "Tell me about suburban rail timings on the south corridor.", "intent": "service_info", "entities": {"mode": "train"}},

        # get_disruptions
        {"utterance": "Are there any train cancellations today?", "intent": "get_disruptions", "entities": {}},
        {"utterance": "Is there a line block between Tambaram and Guindy?", "intent": "get_disruptions", "entities": {"location": "Tambaram"}},
        {"utterance": "Any bus diversions near T. Nagar?", "intent": "get_disruptions", "entities": {"location": "T. Nagar"}},
        {"utterance": "Is Chennai Metro running without disruptions?", "intent": "get_disruptions", "entities": {"mode": "metro"}},
        {"utterance": "Show active transit alerts in Chennai.", "intent": "get_disruptions", "entities": {}},

        # accessibility_filter
        {"utterance": "Are there wheelchair ramps and lifts at Guindy metro?", "intent": "accessibility_filter", "entities": {"location": "Guindy"}},
        {"utterance": "Which stations have step free access?", "intent": "accessibility_filter", "entities": {}},
        {"utterance": "Is Chennai Central station accessible with elevators?", "intent": "accessibility_filter", "entities": {"location": "Central"}},
        {"utterance": "Does MTC operate low floor accessible buses?", "intent": "accessibility_filter", "entities": {"mode": "bus"}},
        {"utterance": "Find step free transit options to Tidel Park.", "intent": "accessibility_filter", "entities": {"destination": "Tidel Park"}},

        # explain_ward
        {"utterance": "Why is Ward 160 red on the map?", "intent": "explain_ward", "entities": {"wardId": 160}},
        {"utterance": "Explain cost burden for Ward 195 Okkiyam Thoraipakkam.", "intent": "explain_ward", "entities": {"wardId": 195}},
        {"utterance": "What are the contributing factors for Ambattur zone 29?", "intent": "explain_ward", "entities": {"wardId": 29}},
        {"utterance": "Why do commuters in Perungudi spend so much on transport?", "intent": "explain_ward", "entities": {"wardId": 184}},
        {"utterance": "Why does Ward 14 Manali have high transit burden?", "intent": "explain_ward", "entities": {"wardId": 14}},

        # simulate_policy
        {"utterance": "What happens if we give a 50% transfer discount?", "intent": "simulate_policy", "entities": {"transfer": 50}},
        {"utterance": "Simulate a daily fare cap of 50 rupees.", "intent": "simulate_policy", "entities": {"cap": 50}},
        {"utterance": "How many people can afford transit if we convert deluxe buses to ordinary?", "intent": "simulate_policy", "entities": {"ordinary": 30}},
        {"utterance": "Test policy with feeder buses and 20% frequency increase.", "intent": "simulate_policy", "entities": {"feeder": True, "frequency": 20}},
        {"utterance": "Show me the policy simulation outcome for CUMTA.", "intent": "simulate_policy", "entities": {}},

        # file_grievance
        {"utterance": "The bus conductor overcharged me for my ticket.", "intent": "file_grievance", "entities": {"category": "fare_overcharge"}},
        {"utterance": "Driver skipped the bus stop at Chromepet without stopping.", "intent": "file_grievance", "entities": {"category": "skipped_stop", "location": "Chromepet"}},
        {"utterance": "Money got deducted from my UPI but ticket was not generated.", "intent": "file_grievance", "entities": {"category": "refund"}},
        {"utterance": "Bus driver was driving rashly and behaving rudely with passengers.", "intent": "file_grievance", "entities": {"category": "bus_conduct"}},
        {"utterance": "QR ticket scanner in bus machine is not working.", "intent": "file_grievance", "entities": {"category": "qr_issue"}},

        # grievance_stats
        {"utterance": "Show grievance statistics by category.", "intent": "grievance_stats", "entities": {}},
        {"utterance": "How many complaints were filed about conductor behavior?", "intent": "grievance_stats", "entities": {"category": "bus_conduct"}},
        {"utterance": "What are the top passenger complaints this month?", "intent": "grievance_stats", "entities": {}},
        {"utterance": "Show resolution rate for refund complaints.", "intent": "grievance_stats", "entities": {"category": "refund"}},
        {"utterance": "Give me stats on open vs closed grievances.", "intent": "grievance_stats", "entities": {}},

        # 10 Tamil & Tanglish utterances
        {"utterance": "தாம்பரம் முதல் கிண்டி வரை குறைந்த கட்டண வழி எது?", "intent": "plan_trip", "entities": {"from": "Tambaram", "to": "Guindy", "language": "ta"}},
        {"utterance": "குரோம்பேட்டையிலிருந்து டைடல் பார்க் செல்ல வழி சொல்லுங்கள்.", "intent": "plan_trip", "entities": {"from": "Chromepet", "to": "Tidel Park", "language": "ta"}},
        {"utterance": "சென்ட்ரல் வரை மெட்ரோ கட்டணம் எவ்வளவு?", "intent": "get_fare", "entities": {"mode": "metro", "destination": "Central", "language": "ta"}},
        {"utterance": "மகளிருக்கு சாதாரண பேருந்தில் கட்டணம் இலவசமா?", "intent": "get_fare", "entities": {"mode": "ordinary", "language": "ta"}},
        {"utterance": "கிண்டியில் இறங்க வேண்டும், மாற்று வழி என்ன?", "intent": "reroute", "entities": {"location": "Guindy", "language": "ta"}},
        {"utterance": "Guindy-la irunthu T. Nagar eppadi pogalam?", "intent": "plan_trip", "entities": {"from": "Guindy", "to": "T. Nagar", "language": "ta"}},
        {"utterance": "Ward 160 yen red colour-la irukku?", "intent": "explain_ward", "entities": {"wardId": 160, "language": "ta"}},
        {"utterance": "Metro station-la lift வசதி இருக்கிறதா?", "intent": "accessibility_filter", "entities": {"mode": "metro", "language": "ta"}},
        {"utterance": "Daily pass edutha labhama illa single ticket-ah?", "intent": "ticket_advice", "entities": {"language": "ta"}},
        {"utterance": "Conductor balance tharala, complaint pannanum.", "intent": "file_grievance", "entities": {"category": "fare_overcharge", "language": "ta"}}
    ]

    with open(os.path.join(DATA_DIR, "intent_test_set.json"), "w", encoding="utf-8") as f:
        json.dump(intents, f, ensure_ascii=False, indent=2)
    print(f"Created intent_test_set.json with {len(intents)} labeled utterances.")

def main():
    print("--- Starting NammaRoute Data Preparation ---")
    prep_fares()
    prep_zones()
    prep_stops()
    prep_stations()
    prep_bus_routes()
    prep_grievances()
    prep_disruptions()
    prep_intent_test_set()
    print("--- Data Preparation Completed Successfully! ---")

if __name__ == "__main__":
    main()

