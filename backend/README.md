# NammaRoute Chennai - FastAPI Backend & Frontend Integration

FastAPI backend powering the **NammaRoute** multimodal transit journey planner, CUMTA affordability policy simulator, and bilingual transit copilot.

---

## 1. Prerequisites & Stack

- **Python**: 3.11+ (tested on Python 3.11 & 3.14)
- **Node.js**: 20+ (with npm or pnpm)
- **Backend Stack**: FastAPI, Pydantic v2, NetworkX, pandas, pyshp, rapidfuzz, uvicorn, google-genai, pytest
- **Frontend Stack**: React 19, Vite 8, Tailwind CSS v4, Zustand, Framer Motion, Leaflet + React-Leaflet

### Install Dependencies

#### Python:
```bash
pip install fastapi uvicorn pydantic networkx pandas pyshp openpyxl rapidfuzz pypdf google-genai pytest
```

#### Node / Frontend:
```bash
npm install
```

---

## 2. Running the Servers

### A. Windows PowerShell

#### Terminal 1 - Start Backend (Port 8000):
```powershell
cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### Terminal 2 - Start Frontend (Port 5173 with Vite Dev Proxy):
```powershell
npm.cmd run dev -- --port 5173
```

### B. Unix / macOS / Linux

#### Terminal 1 - Start Backend:
```bash
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### Terminal 2 - Start Frontend:
```bash
npm run dev -- --port 5173
```

- Interactive UI: [http://localhost:5173](http://localhost:5173)
- Interactive Swagger API docs: [http://localhost:8000/docs](http://localhost:8000/docs)
- OpenAPI schema: [http://localhost:8000/openapi.json](http://localhost:8000/openapi.json)
- Health check: [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

## 3. Adding a Gemini API Key

The assistant is powered by Gemini Flash for natural language understanding and tool execution.
All route finding, fare math, and burden calculations are performed by deterministic Python engines — Gemini only calls these tools.

To configure Gemini:
1. Copy the example environment file:
   ```bash
   cp backend/.env.example backend/.env
   ```
2. Open `backend/.env` and paste your key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. If no key is provided, the system automatically falls back to the deterministic bilingual (English + Tamil) intent engine without interruption.

---

## 4. API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, verified fares flag, and model status |
| `GET` | `/api/config` | Application configuration and active feature flags |
| `GET` | `/api/stats/home` | City-wide baseline stats (average burden, zones analyzed, savings) |
| `POST` | `/api/routes/plan` | Multimodal route planner with gender/bus-type & budget filtering |
| `GET` | `/api/places/search` | Fast place & stop autocomplete (2,171 stops, 65 stations, 280 zones) |
| `GET` | `/api/places/reverse` | Reverse geocoding for coordinates |
| `GET` | `/api/wards` | 280-zone affordability ranking with dynamic scenario parameters |
| `GET` | `/api/wards/{id}` | Detailed socioeconomic and transit cost profile for a single zone |
| `GET` | `/api/map/zones` | Simplified GeoJSON polygons for all 280 zones (<1.3 MB) |
| `POST` | `/api/policy/simulate` | CUMTA policy simulator (transfer discount, daily cap, conversion, feeder) |
| `GET` | `/api/journey/remaining`| Active journey remaining fare and time tracker |
| `GET` | `/api/journey/nearby` | 3 nearest diverse transit stops (bus, metro, suburban rail) |
| `GET` | `/api/journey/alternatives`| 3 alternative routes from current location |
| `POST` | `/api/journey/apply` | Active journey persistence and tracker initializer |
| `POST` | `/api/chat` | Bilingual assistant with tool execution and session memory |
| `GET` | `/api/grievances/stats` | Aggregated citizen complaint analytics |
| `POST` | `/api/grievances` | Masked citizen grievance submission |

---

## 5. Curl Smoke Tests

```bash
# Health Check
curl -s http://localhost:8000/api/health

# Multimodal Route Planning
curl -s -X POST http://localhost:8000/api/routes/plan \
  -H "Content-Type: application/json" \
  -d '{"from": "Chromepet", "to": "Tidel Park", "budget": 50, "trips": 44}'

# Place Autocomplete
curl -s "http://localhost:8000/api/places/search?q=Guindy"

# Wards with Scenario Sliders
curl -s "http://localhost:8000/api/wards?trips=44&incomeMultiplier=1.0&womenShare=0.45"

# Policy Simulation
curl -s -X POST http://localhost:8000/api/policy/simulate \
  -H "Content-Type: application/json" \
  -d '{"transfer": 50, "cap": 50, "ordinary": 30, "frequency": 20, "feeder": true}'

# Chat Assistant
curl -s -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "How much is ordinary bus fare for women?", "language": "en"}'
```

---

## 6. Running Test Suites

### Backend Unit & Integration Tests (pytest)
```bash
python -m pytest backend/tests -v
```
*Output: 32 passed in ~6.0s (100% pass rate)*

### Frontend Unit Tests (Node.js Test Runner)
```bash
node --test src/data.test.ts
node --test src/i18n.test.ts
```
*Output: 16 passed in ~0.6s (100% pass rate)*

### Production Build Verification
```bash
npm run build
```
*Output: Vite build completed in ~5.4s with 0 errors.*

---

## 7. Single Source of Truth for Money (`fares.json`)

All fares, monthly expenses, burden calculations, and policy simulator projections are derived strictly from:
```
backend/data/fares.json
```
No financial figures are hardcoded in application code.

### Updating Fares & Verifying Sources
```bash
python backend/scripts/update_fares.py --ordinary 15 --deluxe 35 --suburban 10 --metro 40 --share 20 --auto 50 --feeder 10 --verify
```
When `--verify` is passed, `verified` is set to `true`, clearing the `unverified_fares` warning in `/api/health`.

