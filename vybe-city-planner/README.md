# VYBE — City Discovery & Experience Planner

A runnable first implementation of the supplied VYBE specification. The frontend is a responsive React app; the backend is a FastAPI service with optional MongoDB persistence.

## Included and working

- Exactly five launch discovery areas: Palghar, Vasai–Virar, Mira–Bhayandar, South Mumbai and Bandra.
- Responsive homepage, area exploration, experience categories, mood selection and multi-step discovery.
- Quick discovery (area, mood, companion) and advanced preferences (budget and time).
- Outing preference briefs saved in browser local storage; wishlist and saved plans persist on the same browser/device.
- Trip-planner form, category navigation, empty/loading-safe states and toast feedback.
- FastAPI health, areas, categories, published-place listing, place draft creation and rule-based recommendation endpoints.
- MongoDB indexes for area/status, category, text, price and GeoJSON coordinates.
- No fabricated venue names, ratings, opening times, prices, reviews or booking availability.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Run the API

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

To enable persistence, set `MONGODB_URI` and `DATABASE_NAME` in `backend/.env`. Without MongoDB, health and area/category endpoints still work, and place/recommendation endpoints return an honest empty-catalogue response.

## Important production work still required

This is a functional starter/MVP, not a claim that every item in the very large master prompt is production complete. Before public launch, add and test: authentication/password reset/email verification, role-based admin UI and authorization, moderation, verified place/event data ingestion, map/geocoding and routing provider, weather provider, image storage, AI explanation provider with strict grounded inputs, group invitations/voting, booking integrations, privacy/data export/deletion, rate limiting, audit logging, automated tests, monitoring, deployment and security review. Configure API keys server-side only and verify current provider terms/pricing before integration.

## Data publishing rule

Create records through the API as drafts. An authorized admin workflow should verify the source, coordinates, prices, hours and restrictions before changing `publication_status` to `published`. The public listing endpoint returns published records only. Coordinates should be stored as GeoJSON `{ "type": "Point", "coordinates": [longitude, latitude] }` for the 2dsphere index.
