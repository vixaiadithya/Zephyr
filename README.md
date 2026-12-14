# Zephyr

**Weather, understood.**

A full-stack weather intelligence application built for the **PM Accelerator Technical Assessment**, combining real-time OpenWeather data, interactive Leaflet/OpenStreetMap visualization, Recharts forecast analytics, Supabase PostgreSQL persistence, and JSON/CSV/PDF data exports.

### Live Deployment
- **Frontend (Vercel)**: https://zephyr-frontend-zeta.vercel.app
- **Backend API (Vercel)**: https://zephyr-api-azure.vercel.app
- **API Docs (Swagger UI)**: https://zephyr-api-azure.vercel.app/docs

---

## 1. Project Overview

Zephyr provides a calm, human-centered interface for exploring live weather conditions, 5-day / 3-hour forecasts, and spatial context. All external weather API calls and database operations are routed through a dedicated FastAPI backend so credentials never touch the browser.

## 2. Problem Statement

Many weather demos either expose API keys in client-side JavaScript, rely on static/mocked data, or group forecasts in UTC instead of the destination's local calendar date. Zephyr solves these by:
- Isolating `OPENWEATHER_API_KEY` and `DATABASE_URL` on the FastAPI backend.
- Converting OpenWeather timestamps using the location's `city.timezone` offset before grouping daily forecasts.
- Persisting verified weather snapshots in Supabase PostgreSQL with full CRUD and export support.

## 3. Key Features

- **Location Search & Geolocation**: Search by city name, postal code, or browser geolocation via OpenWeather Geocoding.
- **Current Weather Dashboard**: Live metric (°C) temperature, feels-like, humidity, wind speed, pressure, visibility, cloudiness, and sunrise/sunset.
- **5-Day Forecast & Visualization**: Daily min/max summaries grouped by local calendar date, precipitation probability (`pop_pct`), and a Recharts 3-hour temperature curve.
- **Interactive Map**: Leaflet + OpenStreetMap centered on verified coordinates with dynamic marker updates.
- **Saved Searches & CRUD**: Create, read, update/refresh, and delete weather requests in Supabase PostgreSQL.
- **Data Export**: Download persisted records in **JSON**, **CSV**, or **PDF** (ReportLab).

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 7, JavaScript, Tailwind CSS, Recharts, Leaflet, OpenStreetMap, Lucide Icons |
| **Backend** | Python 3.14, FastAPI, SQLAlchemy 2.0, Pydantic, HTTPX, ReportLab, Pytest |
| **Database** | Supabase PostgreSQL (`psycopg[binary]`) |
| **Weather Provider** | OpenWeather API (Geocoding 1.0, Current 2.5, Forecast 2.5, History 3.0 Timemachine) |

## 5. System Architecture

```mermaid
flowchart LR
    User["User Browser"] --> FE["React + Vite Frontend"]
    FE -->|"/api/v1/*"| API["FastAPI Backend"]
    FE -->|"Map Tiles"| OSM["Leaflet / OpenStreetMap"]
    API -->|"OPENWEATHER_API_KEY"| OW["OpenWeather API"]
    API <-->|"SQLAlchemy ORM"| DB["Supabase PostgreSQL"]
```

## 6. Application Workflow

1. User searches for a city, postal code, or clicks **Current** in the location bar.
2. Frontend calls `GET /api/v1/locations/search`; FastAPI queries OpenWeather Geocoding and returns verified coordinates.
3. Frontend fetches `GET /api/v1/weather/current` and `GET /api/v1/weather/forecast` in parallel, updating the dashboard, Recharts curve, and Leaflet marker.
4. User can save a snapshot (`POST /api/v1/weather/requests`), refresh/update (`PUT`), delete (`DELETE`), or export (`JSON` / `CSV` / `PDF`).

## 7. Weather Data Integration

- **Geocoding**: `/geo/1.0/direct`, `/geo/1.0/zip`, `/geo/1.0/reverse`
- **Current Weather**: `/data/2.5/weather?units=metric`
- **5-Day / 3-Hour Forecast**: `/data/2.5/forecast?units=metric` (grouped by local date via `city.timezone`)
- **Historical Weather**: `/data/3.0/history/timemachine` (returns `403 SUBSCRIPTION_RESTRICTED` if the API key lacks 3.0 access; never fabricates data)

## 8. Interactive Map Integration

Implemented in `frontend/src/components/InteractiveMap.jsx` using `react-leaflet` and OpenStreetMap tiles. Whenever `selectedLocation` changes, `RecenterMap` updates the map view and marker popup to the verified coordinates.

## 9. Database Architecture

- **`weather_requests`**: `id` (UUID PK), `location_name`, `country`, `state`, `latitude`, `longitude`, `start_date`, `end_date`, `request_type` (`current` | `forecast` | `historical`), `created_at`, `updated_at`.
- **`weather_records`**: `id` (UUID PK), `request_id` (UUID FK → `weather_requests.id` `ON DELETE CASCADE`), `recorded_at`, `temperature_c`, `feels_like_c`, `temp_min_c`, `temp_max_c`, `humidity`, `pressure_hpa`, `wind_speed_ms`, `wind_deg`, `visibility_m`, `clouds_pct`, `weather_main`, `weather_description`, `weather_icon`, `sunrise`, `sunset`, `data_source`, `retrieved_at`.

## 10. CRUD Operations

- **CREATE**: `POST /api/v1/weather/requests` — validates dates (`start_date <= end_date`) and coordinates, confirms location via Geocoding, fetches live OpenWeather data, and persists to Supabase.
- **READ**: `GET /api/v1/weather/requests` and `GET /api/v1/weather/requests/{id}`.
- **UPDATE**: `PUT /api/v1/weather/requests/{id}` — updates metadata and refreshes current weather records.
- **DELETE**: `DELETE /api/v1/weather/requests/{id}` — deletes request and cascades to child records.

## 11. Weather Forecast Visualization

`frontend/src/components/ForecastSection.jsx` renders 5 daily summary cards alongside a Recharts `AreaChart` displaying 3-hour temperature progression in °C.

## 12. JSON, CSV and PDF Export

`GET /api/v1/weather/export?format=json|csv|pdf` (with optional `request_id` filter) streams persisted Supabase records using Python's `json`, `csv`, and `reportlab` libraries.

## 13. API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service, OpenWeather, and database readiness |
| `GET` | `/api/v1/locations/search` | City, zip, or reverse-geocoding search |
| `GET` | `/api/v1/weather/current` | Current weather conditions (metric) |
| `GET` | `/api/v1/weather/forecast` | 5-day / 3-hour forecast grouped by local date |
| `GET` | `/api/v1/weather/history` | Historical Timemachine 3.0 (subscription-gated) |
| `POST` | `/api/v1/weather/requests` | Create and persist a weather request |
| `GET` | `/api/v1/weather/requests` | List all saved requests |
| `GET` | `/api/v1/weather/requests/{id}` | Get a saved request by UUID |
| `PUT` | `/api/v1/weather/requests/{id}` | Update a saved request |
| `DELETE` | `/api/v1/weather/requests/{id}` | Delete a saved request |
| `GET` | `/api/v1/weather/export` | Export saved records (`json`, `csv`, `pdf`) |

Interactive Swagger UI is available at `http://127.0.0.1:8765/docs` when the backend is running.

## 14. Installation and Setup

### Backend
```powershell
cd backend
copy .env.example .env
pip install -r requirements.txt
```

### Frontend
```powershell
cd frontend
npm install
```

## 15. Environment Variables

Configure `backend/.env` (never committed to Git):
- `OPENWEATHER_API_KEY`: Your OpenWeather API key.
- `DATABASE_URL`: Your Supabase PostgreSQL connection URI.
- `ALLOWED_ORIGINS`: Comma-separated CORS origins (default: `http://localhost:5173,http://127.0.0.1:5173`).

## 16. Running the Application

**Terminal 1 (Backend):**
```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload
```

**Terminal 2 (Frontend):**
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

## 17. Testing and Verification

- **Backend Unit & Regression Tests**: `python -m pytest tests/test_api.py -v` — **5 passed** (health, coordinate validation, date-range validation, local-timezone forecast grouping, and `pop_pct` handling).
- **Frontend Production Build**: `npm run build` — **passed** (`2043` modules transformed).
- **Live Persistence & Exports**: Verified against Supabase PostgreSQL and `GET /api/v1/weather/export` (`200 OK` for JSON, CSV, and PDF).

## 18. Security Considerations

- `backend/.env` is excluded via `.gitignore` and verified untracked.
- `OPENWEATHER_API_KEY` and `DATABASE_URL` are never exposed to `frontend/`.
- SQLAlchemy parameterized queries prevent SQL injection; CORS is restricted to `ALLOWED_ORIGINS`.

## 19. Known Limitations

- OpenWeather History 3.0 Timemachine requires a paid OpenWeather subscription.
- Brave Shields may block `localhost` download links (`ERR_BLOCKED_BY_CLIENT`); use Chrome or disable Shields for `localhost` when testing browser downloads.

## 20. Future Improvements

- Light/Dark theme toggle in the frontend header.
- `"Open in Google Maps"` external link in the map panel.
- CSV formula-injection prefixing for spreadsheet safety.

## 21. Project Structure

```text
Zephyr/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── api/v1/endpoints.py
│   │   ├── core/config.py
│   │   ├── db/database.py
│   │   ├── models/weather.py
│   │   ├── schemas/weather.py
│   │   ├── services/export.py
│   │   ├── services/openweather.py
│   │   └── main.py
│   └── tests/test_api.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/client.js
        ├── components/
        │   ├── CurrentWeatherHero.jsx
        │   ├── ForecastSection.jsx
        │   ├── InteractiveMap.jsx
        │   ├── LocationBar.jsx
        │   ├── PMAcceleratorInfo.jsx
        │   └── SavedRequestsPanel.jsx
        ├── App.jsx
        └── main.jsx
```

## 22. Author Information

Built for the **PM Accelerator AI Engineer Internship Technical Assessment**.
