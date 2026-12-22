"""
Live HTTP smoke tester for NammaRoute API endpoints.
Starts uvicorn, probes all endpoints over HTTP, and prints results.
"""

import subprocess
import time
import json
import urllib.request
import urllib.error
import sys
import os

PORT = 8000
BASE_URL = f"http://127.0.0.1:{PORT}"

def test_endpoint(name, url, method="GET", payload=None):
    req = urllib.request.Request(url, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    data_bytes = json.dumps(payload).encode("utf-8") if payload else None
    
    try:
        with urllib.request.urlopen(req, data=data_bytes, timeout=5) as response:
            status = response.status
            body = json.loads(response.read().decode("utf-8"))
            print(f"  [OK] {name} ({method} {url}) -> status {status}")
            return body
    except Exception as e:
        print(f"  [FAIL] {name} ({method} {url}) -> error: {e}")
        return None

def main():
    print(f"Starting uvicorn server on port {PORT}...")
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(PORT)],
        cwd=backend_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )

    try:
        # Wait for startup
        time.sleep(3.5)
        print("--- Testing Live Endpoints ---")
        
        test_endpoint("Root", f"{BASE_URL}/")
        test_endpoint("Health", f"{BASE_URL}/api/health")
        test_endpoint("Config", f"{BASE_URL}/api/config")
        test_endpoint("Home Stats", f"{BASE_URL}/api/stats/home")
        
        plan_res = test_endpoint("Plan Routes", f"{BASE_URL}/api/routes/plan", method="POST", payload={
            "from": "Chromepet",
            "to": "Tidel Park",
            "budget": 50,
            "income": "13500",
            "trips": 44,
            "preferences": ["cheapest"]
        })
        if plan_res:
            print(f"    Options: {len(plan_res.get('options', []))}, Badge: {plan_res['options'][0].get('badge')}")

        test_endpoint("Wards Filtered", f"{BASE_URL}/api/wards?income=Low&modes=ordinary,metro&q=Alandur")
        test_endpoint("Ward 160", f"{BASE_URL}/api/wards/160")
        test_endpoint("Map Zones GeoJSON", f"{BASE_URL}/api/map/zones")
        
        sim_res = test_endpoint("Policy Simulate", f"{BASE_URL}/api/policy/simulate", method="POST", payload={
            "transfer": 50,
            "cap": 50,
            "ordinary": 30,
            "frequency": 20,
            "feeder": True
        })
        if sim_res:
            print(f"    Savings: ₹{sim_res.get('savings')}, Top lever: {sim_res['impacts'][0]['label']}")

        test_endpoint("Journey Remaining", f"{BASE_URL}/api/journey/remaining?location=Guindy&destination=T.%20Nagar")
        test_endpoint("Journey Nearby", f"{BASE_URL}/api/journey/nearby?location=Guindy")
        test_endpoint("Journey Alternatives", f"{BASE_URL}/api/journey/alternatives?location=Guindy")
        
        test_endpoint("Journey Apply", f"{BASE_URL}/api/journey/apply", method="POST", payload={
            "from": "Tambaram",
            "to": "T. Nagar",
            "routeId": 2
        })

        test_endpoint("Chat Assistant (En)", f"{BASE_URL}/api/chat", method="POST", payload={
            "session_id": "curl_test",
            "message": "What is the cheapest route?",
            "language": "en"
        })

        test_endpoint("Chat Assistant (Ta)", f"{BASE_URL}/api/chat", method="POST", payload={
            "session_id": "curl_test",
            "message": "தாம்பரம் முதல் கிண்டி வரை கட்டணம் என்ன?",
            "language": "ta"
        })

        test_endpoint("File Grievance", f"{BASE_URL}/api/grievances", method="POST", payload={
            "category": "fare_overcharge",
            "text": "Conductor took extra money. Contact 9876543210 or user@test.com",
            "location": "Guindy"
        })

        test_endpoint("Grievance Stats", f"{BASE_URL}/api/grievances/stats")
        test_endpoint("Assumptions", f"{BASE_URL}/api/assumptions")

        print("--- All Endpoints Probed Successfully ---")
    finally:
        proc.terminate()
        proc.wait(timeout=3)
        print("Uvicorn server cleanly terminated.")

if __name__ == "__main__":
    main()

