"""
Multimodal transit graph using NetworkX covering Chennai's transit network.
Hand-curated with ~50 nodes covering all 7 UI places pairwise with realistic interchanges.
"""

import networkx as nx
from typing import Dict, List, Tuple
from app.engine.fares import fare_engine

PLACES = [
    "Chromepet",
    "Tidel Park",
    "Tambaram",
    "Guindy",
    "T. Nagar",
    "Avadi",
    "Central",
]

def build_transit_graph() -> nx.MultiDiGraph:
    G = nx.MultiDiGraph()

    # 1. Places (Centroids)
    for p in PLACES:
        G.add_node(p, type="place")

    # 2. Key Transit Stations & Junctions
    stations = [
        # South Suburban Rail
        "Tambaram_Rail", "Chromepet_Rail", "Pallavaram_Rail", "Tirusulam_Rail",
        "Guindy_Rail", "Saidapet_Rail", "Mambalam_Rail", "Egmore_Rail", "Central_Rail",
        # West Suburban Rail
        "Avadi_Rail", "Ambattur_Rail", "Villivakkam_Rail", "Perambur_Rail",
        # MRTS (Suburban Rail)
        "Tidel_Park_MRTS", "Thiruvanmiyur_MRTS", "Mylapore_MRTS", "Chepauk_MRTS",
        # Metro Blue Line
        "Airport_Metro", "Alandur_Metro", "Guindy_Metro", "Saidapet_Metro",
        "T_Nagar_Metro_Junction", "Central_Metro",
        # Metro Green Line
        "Koyambedu_Metro", "Vadapalani_Metro", "Ashok_Nagar_Metro",
        # Bus Terminals / Road Hubs
        "Tambaram_BT", "Chromepet_BT", "Guindy_BT", "T_Nagar_BT", "Avadi_BT",
        "Central_BT", "Tidel_Park_BT", "Koyambedu_CMBT", "Velachery_Hub"
    ]
    for s in stations:
        G.add_node(s, type="transit_node")

    def add_bidirectional_edge(u, v, mode, fare_mode, time_min, walk_min=0, distance_km=1.0, transfer_penalty=0):
        # Forward
        G.add_edge(u, v, mode=mode, fare_mode=fare_mode, time=time_min, walk=walk_min,
                   distance_km=distance_km, transfer_penalty=transfer_penalty)
        # Reverse
        G.add_edge(v, u, mode=mode, fare_mode=fare_mode, time=time_min, walk=walk_min,
                   distance_km=distance_km, transfer_penalty=transfer_penalty)

    # --- Local access legs (Place to Stations/Terminals) ---
    # Chromepet
    add_bidirectional_edge("Chromepet", "Chromepet_Rail", "walk", "walk", 3, walk_min=3, distance_km=0.2)
    add_bidirectional_edge("Chromepet", "Chromepet_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    # Tambaram
    add_bidirectional_edge("Tambaram", "Tambaram_Rail", "walk", "walk", 4, walk_min=4, distance_km=0.3)
    add_bidirectional_edge("Tambaram", "Tambaram_BT", "walk", "walk", 3, walk_min=3, distance_km=0.2)
    # Guindy
    add_bidirectional_edge("Guindy", "Guindy_Rail", "walk", "walk", 3, walk_min=3, distance_km=0.25)
    add_bidirectional_edge("Guindy", "Guindy_Metro", "walk", "walk", 3, walk_min=3, distance_km=0.25)
    add_bidirectional_edge("Guindy", "Guindy_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    add_bidirectional_edge("Guindy_Rail", "Guindy_Metro", "walk", "walk", 2, walk_min=2, distance_km=0.1)
    # T. Nagar
    add_bidirectional_edge("T. Nagar", "Mambalam_Rail", "walk", "walk", 4, walk_min=4, distance_km=0.3)
    add_bidirectional_edge("T. Nagar", "T_Nagar_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    add_bidirectional_edge("T. Nagar", "T_Nagar_Metro_Junction", "walk", "walk", 7, walk_min=7, distance_km=0.6)
    # Tidel Park
    add_bidirectional_edge("Tidel Park", "Tidel_Park_MRTS", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    add_bidirectional_edge("Tidel Park", "Tidel_Park_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    # Avadi
    add_bidirectional_edge("Avadi", "Avadi_Rail", "walk", "walk", 3, walk_min=3, distance_km=0.2)
    add_bidirectional_edge("Avadi", "Avadi_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    # Central
    add_bidirectional_edge("Central", "Central_Rail", "walk", "walk", 3, walk_min=3, distance_km=0.2)
    add_bidirectional_edge("Central", "Central_Metro", "walk", "walk", 3, walk_min=3, distance_km=0.2)
    add_bidirectional_edge("Central", "Central_BT", "walk", "walk", 2, walk_min=2, distance_km=0.15)
    add_bidirectional_edge("Central_Rail", "Central_Metro", "walk", "walk", 3, walk_min=3, distance_km=0.2)

    # --- Suburban Rail (South Line) ---
    add_bidirectional_edge("Tambaram_Rail", "Chromepet_Rail", "train", "suburban", 8, distance_km=5.0)
    add_bidirectional_edge("Chromepet_Rail", "Pallavaram_Rail", "train", "suburban", 4, distance_km=2.5)
    add_bidirectional_edge("Pallavaram_Rail", "Tirusulam_Rail", "train", "suburban", 4, distance_km=3.0)
    add_bidirectional_edge("Tirusulam_Rail", "Guindy_Rail", "train", "suburban", 8, distance_km=6.0)
    add_bidirectional_edge("Guindy_Rail", "Saidapet_Rail", "train", "suburban", 4, distance_km=2.5)
    add_bidirectional_edge("Saidapet_Rail", "Mambalam_Rail", "train", "suburban", 4, distance_km=2.0)
    add_bidirectional_edge("Mambalam_Rail", "Egmore_Rail", "train", "suburban", 12, distance_km=7.0)
    add_bidirectional_edge("Egmore_Rail", "Central_Rail", "train", "suburban", 5, distance_km=2.5)

    # --- Suburban Rail (West Line) ---
    add_bidirectional_edge("Avadi_Rail", "Ambattur_Rail", "train", "suburban", 8, distance_km=6.0)
    add_bidirectional_edge("Ambattur_Rail", "Villivakkam_Rail", "train", "suburban", 8, distance_km=5.5)
    add_bidirectional_edge("Villivakkam_Rail", "Perambur_Rail", "train", "suburban", 5, distance_km=3.5)
    add_bidirectional_edge("Perambur_Rail", "Central_Rail", "train", "suburban", 8, distance_km=5.0)

    # --- MRTS Rail (Suburban Fare) ---
    add_bidirectional_edge("Tidel_Park_MRTS", "Thiruvanmiyur_MRTS", "train", "suburban", 3, distance_km=1.5)
    add_bidirectional_edge("Thiruvanmiyur_MRTS", "Mylapore_MRTS", "train", "suburban", 8, distance_km=4.5)
    add_bidirectional_edge("Mylapore_MRTS", "Chepauk_MRTS", "train", "suburban", 9, distance_km=5.0)
    add_bidirectional_edge("Chepauk_MRTS", "Central_Rail", "train", "suburban", 8, distance_km=4.0)

    # --- Metro Rail (Blue Line) ---
    add_bidirectional_edge("Airport_Metro", "Alandur_Metro", "metro", "metro", 8, distance_km=5.0)
    add_bidirectional_edge("Alandur_Metro", "Guindy_Metro", "metro", "metro", 4, distance_km=2.8)
    add_bidirectional_edge("Guindy_Metro", "Saidapet_Metro", "metro", "metro", 5, distance_km=3.2)
    add_bidirectional_edge("Saidapet_Metro", "T_Nagar_Metro_Junction", "metro", "metro", 4, distance_km=2.0)
    add_bidirectional_edge("T_Nagar_Metro_Junction", "Central_Metro", "metro", "metro", 16, distance_km=9.5)

    # --- Metro Rail (Green Line) ---
    # Alandur is the interchange between Blue and Green!
    add_bidirectional_edge("Alandur_Metro", "Ashok_Nagar_Metro", "metro", "metro", 5, distance_km=3.0)
    add_bidirectional_edge("Ashok_Nagar_Metro", "Vadapalani_Metro", "metro", "metro", 4, distance_km=2.2)
    add_bidirectional_edge("Vadapalani_Metro", "Koyambedu_Metro", "metro", "metro", 6, distance_km=4.0)
    add_bidirectional_edge("Koyambedu_Metro", "Central_Metro", "metro", "metro", 16, distance_km=10.0)

    # --- Bus Network (Ordinary & Deluxe on road corridors) ---
    # GST Road Corridor: Tambaram - Chromepet - Guindy - T. Nagar - Central
    # Ordinary Bus (B1)
    add_bidirectional_edge("Tambaram_BT", "Chromepet_BT", "ordinary", "ordinary", 12, distance_km=5.5)
    add_bidirectional_edge("Chromepet_BT", "Guindy_BT", "ordinary", "ordinary", 28, distance_km=12.0)
    add_bidirectional_edge("Guindy_BT", "T_Nagar_BT", "ordinary", "ordinary", 15, distance_km=6.0)
    add_bidirectional_edge("T_Nagar_BT", "Central_BT", "ordinary", "ordinary", 28, distance_km=9.0)

    # Deluxe Bus (B2) - Faster travel, higher fare
    add_bidirectional_edge("Tambaram_BT", "Chromepet_BT", "deluxe", "deluxe", 10, distance_km=5.5)
    add_bidirectional_edge("Chromepet_BT", "Guindy_BT", "deluxe", "deluxe", 22, distance_km=12.0)
    add_bidirectional_edge("Guindy_BT", "T_Nagar_BT", "deluxe", "deluxe", 12, distance_km=6.0)
    add_bidirectional_edge("T_Nagar_BT", "Central_BT", "deluxe", "deluxe", 22, distance_km=9.0)

    # Cross-corridor: Guindy to Tidel Park (via Sardar Patel Rd / OMR)
    add_bidirectional_edge("Guindy_BT", "Tidel_Park_BT", "ordinary", "ordinary", 20, distance_km=8.5)
    add_bidirectional_edge("Guindy_BT", "Tidel_Park_BT", "deluxe", "deluxe", 16, distance_km=8.5)
    add_bidirectional_edge("Guindy", "Tidel Park", "share", "share", 18, distance_km=8.5)
    add_bidirectional_edge("Guindy", "Tidel Park", "auto", "auto", 15, distance_km=8.5)

    # Direct bus 570 / 119: Guindy / T. Nagar to Tidel Park / OMR
    add_bidirectional_edge("T_Nagar_BT", "Tidel_Park_BT", "ordinary", "ordinary", 25, distance_km=10.0)
    add_bidirectional_edge("T_Nagar_BT", "Tidel_Park_BT", "deluxe", "deluxe", 20, distance_km=10.0)

    # Avadi Corridors (West - Central and West - Guindy)
    add_bidirectional_edge("Avadi_BT", "Koyambedu_CMBT", "ordinary", "ordinary", 35, distance_km=14.0)
    add_bidirectional_edge("Avadi_BT", "Koyambedu_CMBT", "deluxe", "deluxe", 28, distance_km=14.0)
    add_bidirectional_edge("Avadi_BT", "Central_BT", "ordinary", "ordinary", 55, distance_km=21.0)
    add_bidirectional_edge("Avadi_BT", "Central_BT", "deluxe", "deluxe", 45, distance_km=21.0)
    add_bidirectional_edge("Koyambedu_CMBT", "Guindy_BT", "ordinary", "ordinary", 25, distance_km=10.0)
    add_bidirectional_edge("Koyambedu_CMBT", "Guindy_BT", "deluxe", "deluxe", 20, distance_km=10.0)
    add_bidirectional_edge("Koyambedu_CMBT", "T_Nagar_BT", "ordinary", "ordinary", 22, distance_km=8.5)

    # Direct auto / share auto options between all pairs
    add_bidirectional_edge("Chromepet", "Tidel Park", "auto", "auto", 35, distance_km=17.0)
    add_bidirectional_edge("Tambaram", "Tidel Park", "auto", "auto", 42, distance_km=21.0)
    add_bidirectional_edge("Tambaram", "Guindy", "share", "share", 30, distance_km=15.0)
    add_bidirectional_edge("Chromepet", "Guindy", "share", "share", 22, distance_km=11.0)
    add_bidirectional_edge("Guindy", "T. Nagar", "share", "share", 12, distance_km=5.5)
    add_bidirectional_edge("T. Nagar", "Central", "share", "share", 22, distance_km=8.5)

    return G

transit_graph = build_transit_graph()

