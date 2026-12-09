import asyncio
from datetime import datetime, timezone
import json
import math
import os
import re
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .data import (
    AREAS,
    AREAS_META,
    BUDGETS,
    CATEGORIES,
    CATEGORIES_META,
    COMPANIONS,
    MOODS,
    TIME_SLOTS,
)
from .storage import VybeStore

load_dotenv()

MOOD_WEIGHT = 0.25
COMPANION_WEIGHT = 0.20
INTEREST_WEIGHT = 0.20
TIME_WEIGHT = 0.15
DISTANCE_WEIGHT = 0.10
QUALITY_WEIGHT = 0.10

AREA_COORDS_LOOKUP = {a["name"]: a["coordinates"] for a in AREAS_META}

app = FastAPI(
    title="VYBE Discovery API",
    version="2.1.0",
    description="Real-time API for personalized city discovery, open-source map plotting, and outing planning.",
)

allowed_origins = [
    os.getenv("FRONTEND_ORIGIN", "http://localhost:5173"),
    "http://127.0.0.1:5173",
    "http://localhost:4173",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = VybeStore()
_subscribers: set[asyncio.Queue[str]] = set()


async def _broadcast(event_type: str, detail: dict[str, Any] | None = None) -> None:
    if not _subscribers:
        return
    payload = json.dumps({"type": event_type, "detail": detail or {}, "ts": datetime.now(timezone.utc).isoformat()})
    for q in list(_subscribers):
        try:
            q.put_nowait(payload)
        except Exception:
            _subscribers.discard(q)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "place"


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _place_distance_km(place: dict[str, Any], lat: Optional[float], lng: Optional[float]) -> Optional[float]:
    if lat is None or lng is None:
        return None
    coords = (place.get("coordinates") or {}).get("coordinates")
    if not coords or len(coords) < 2:
        return None
    p_lng, p_lat = float(coords[0]), float(coords[1])
    return _haversine_km(lat, lng, p_lat, p_lng)


def _parse_budget_max(budget_label: Optional[str]) -> Optional[int]:
    if not budget_label or budget_label == "No fixed budget":
        return None
    if "Under ₹500" in budget_label:
        return 500
    if "₹500–₹1,000" in budget_label:
        return 1000
    if "₹1,000–₹2,500" in budget_label:
        return 2500
    if "₹2,500–₹5,000" in budget_label:
        return 5000
    return None


class Preferences(BaseModel):
    area: Optional[str] = None
    moods: list[str] = Field(default_factory=list)
    companion: Optional[str] = None
    budget_label: Optional[str] = None
    time_of_day: Optional[str] = None
    interests: list[str] = Field(default_factory=list)
    category: Optional[str] = None
    indoor_outdoor: Optional[str] = None
    family_friendly: Optional[bool] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    max_distance_km: Optional[float] = None


class PlaceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    slug: Optional[str] = None
    description: str = ""
    area: str
    locality: Optional[str] = None
    category: str
    address: Optional[str] = None
    coordinates: Optional[dict[str, Any]] = None
    image_urls: list[str] = Field(default_factory=list)
    price_min: Optional[int] = None
    price_max: Optional[int] = None
    price_currency: str = "INR"
    opening_hours: Optional[dict[str, Any]] = None
    booking_url: Optional[str] = None
    supported_moods: list[str] = Field(default_factory=list)
    supported_companions: list[str] = Field(default_factory=list)
    amenities: list[str] = Field(default_factory=list)
    indoor_outdoor: Optional[str] = None
    best_time_of_day: list[str] = Field(default_factory=list)
    is_hidden_gem: bool = False
    family_friendly: Optional[bool] = None
    age_restrictions: Optional[str] = None
    accessibility_information: Optional[str] = None
    data_source: Optional[str] = "Community submission"
    publication_status: str = "draft"


class PlaceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    area: Optional[str] = None
    locality: Optional[str] = None
    category: Optional[str] = None
    address: Optional[str] = None
    coordinates: Optional[dict[str, Any]] = None
    image_urls: Optional[list[str]] = None
    price_min: Optional[int] = None
    price_max: Optional[int] = None
    supported_moods: Optional[list[str]] = None
    supported_companions: Optional[list[str]] = None
    amenities: Optional[list[str]] = None
    indoor_outdoor: Optional[str] = None
    best_time_of_day: Optional[list[str]] = None
    is_hidden_gem: Optional[bool] = None
    family_friendly: Optional[bool] = None
    accessibility_information: Optional[str] = None
    publication_status: Optional[str] = None


class PlanCreate(BaseModel):
    title: Optional[str] = None
    area: str
    moods: list[str] = Field(default_factory=list)
    companion: str = "Friends"
    budget: str = "₹500–₹1,000"
    time_of_day: str = "Evening"
    stops: list[dict[str, Any]] = Field(default_factory=list)
    notes: Optional[str] = None


class WishlistToggle(BaseModel):
    item_key: Optional[str] = None
    place_id: Optional[str] = None
    name: str
    area: Optional[str] = None
    category: Optional[str] = None


def _score_candidates(prefs: Preferences) -> list[dict[str, Any]]:
    area_filter = None if (not prefs.area or prefs.area == "All") else prefs.area
    if area_filter and area_filter not in AREAS:
        raise HTTPException(422, "Unsupported discovery area.")

    candidates = store.list_places(
        area=area_filter,
        category=prefs.category,
        status="published",
        limit=500,
    )

    ranked = []
    for place in candidates:
        supported_companions = place.get("supported_companions", [])
        if prefs.companion and supported_companions and prefs.companion not in supported_companions:
            continue
        if prefs.family_friendly is True and place.get("family_friendly") is False:
            continue
        if prefs.indoor_outdoor and prefs.indoor_outdoor != "Any":
            place_io = place.get("indoor_outdoor")
            if place_io and place_io != "Both" and place_io != prefs.indoor_outdoor:
                continue

        dist_km = _place_distance_km(place, prefs.lat, prefs.lng)
        if prefs.max_distance_km is not None and dist_km is not None and dist_km > prefs.max_distance_km:
            continue

        score = 0.0
        reasons: list[str] = []

        if prefs.moods:
            overlap = set(prefs.moods) & set(place.get("supported_moods", []))
            score += (len(overlap) / len(prefs.moods)) * MOOD_WEIGHT
            if overlap:
                reasons.append("matches your " + ", ".join(sorted(overlap)).lower() + " mood")

        if prefs.companion:
            compatible = not supported_companions or prefs.companion in supported_companions
            score += (1.0 if compatible else 0.0) * COMPANION_WEIGHT
            if compatible:
                reasons.append(f"great for {prefs.companion.lower()}")

        if prefs.interests:
            amenity_lower = {a.lower() for a in place.get("amenities", [])}
            interest_hits = [i for i in prefs.interests if i.lower() in amenity_lower]
            score += (len(interest_hits) / len(prefs.interests)) * INTEREST_WEIGHT
            if interest_hits:
                reasons.append("offers " + ", ".join(interest_hits).lower())

        best_times = place.get("best_time_of_day", [])
        if prefs.time_of_day:
            if prefs.time_of_day == "Full day" and best_times:
                score += TIME_WEIGHT
                reasons.append("works well across the day")
            elif best_times and prefs.time_of_day in best_times:
                score += TIME_WEIGHT
                reasons.append(f"suited for {prefs.time_of_day.lower()}")

        if dist_km is not None:
            proximity = max(0.0, 1.0 - min(dist_km, 30.0) / 30.0)
            score += proximity * DISTANCE_WEIGHT
            reasons.append(f"{dist_km} km away")

        if place.get("last_verified_at"):
            score += QUALITY_WEIGHT

        enriched = dict(place)
        if dist_km is not None:
            enriched["distance_km"] = dist_km

        ranked.append(
            {
                "place": enriched,
                "match_score": min(99, max(18, round(score * 100))),
                "why": reasons or [f"curated in {place['area']}"],
            }
        )

    ranked.sort(key=lambda item: item["match_score"], reverse=True)
    return ranked


@app.get("/api/events")
async def stream_events():
    queue: asyncio.Queue[str] = asyncio.Queue(maxsize=32)
    _subscribers.add(queue)

    async def event_generator():
        try:
            yield f"data: {json.dumps({'type': 'connected', 'ts': datetime.now(timezone.utc).isoformat()})}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            _subscribers.discard(queue)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.get("/api/health")
def health():
    stats = store.stats()
    return {
        "status": "ok",
        "database": store.backend_mode,
        "places_total": stats["total"],
        "places_published": stats["published"],
        "places_drafts": stats["drafts"],
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/metadata")
def get_metadata():
    stats = store.stats()
    areas = [{**area, "place_count": stats["by_area"].get(area["name"], 0)} for area in AREAS_META]
    categories = [{**cat, "place_count": stats["by_category"].get(cat["name"], 0)} for cat in CATEGORIES_META]
    return {
        "areas": areas,
        "categories": categories,
        "moods": MOODS,
        "companions": COMPANIONS,
        "budgets": BUDGETS,
        "time_slots": TIME_SLOTS,
        "stats": stats,
    }


@app.get("/api/areas")
def get_areas():
    stats = store.stats()
    return {"areas": [{**area, "place_count": stats["by_area"].get(area["name"], 0)} for area in AREAS_META]}


@app.get("/api/categories")
def get_categories():
    stats = store.stats()
    return {
        "categories": [cat["name"] for cat in CATEGORIES_META],
        "items": [{**cat, "place_count": stats["by_category"].get(cat["name"], 0)} for cat in CATEGORIES_META],
    }


@app.get("/api/places")
def list_places(
    area: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    mood: Optional[str] = Query(default=None),
    companion: Optional[str] = Query(default=None),
    status: str = Query(default="published"),
    hidden_gems_only: bool = Query(default=False),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    max_distance_km: Optional[float] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
):
    if area and area != "All" and area not in AREAS:
        raise HTTPException(422, "Unsupported discovery area.")
    if status not in {"published", "draft", "all"}:
        raise HTTPException(422, "Invalid publication status filter.")
    area_val = None if (not area or area == "All") else area
    docs = store.list_places(
        area=area_val,
        category=category,
        q=q,
        mood=mood,
        companion=companion,
        status=status,
        hidden_gems_only=hidden_gems_only,
        limit=limit,
    )

    if lat is not None and lng is not None:
        enriched = []
        for d in docs:
            dist = _place_distance_km(d, lat, lng)
            if max_distance_km is not None and dist is not None and dist > max_distance_km:
                continue
            item = dict(d)
            if dist is not None:
                item["distance_km"] = dist
            enriched.append(item)
        enriched.sort(key=lambda x: x.get("distance_km", 9999.0))
        docs = enriched

    return {"items": docs, "total": len(docs), "source": store.backend_mode}


@app.get("/api/places/{place_id}")
def get_place(place_id: str):
    place = store.get_place(place_id)
    if not place:
        raise HTTPException(404, "Place not found.")
    return place


@app.post("/api/places")
async def create_place(place: PlaceCreate):
    if place.area not in AREAS:
        raise HTTPException(422, "Place must belong to one of the five launch discovery areas.")
    if place.category not in CATEGORIES:
        raise HTTPException(422, "Unsupported place category.")
    if place.publication_status not in {"draft", "published"}:
        raise HTTPException(422, "publication_status must be 'draft' or 'published'.")

    payload = place.model_dump()
    payload["slug"] = payload.get("slug") or _slugify(place.name)
    if not payload.get("coordinates"):
        payload["coordinates"] = AREA_COORDS_LOOKUP.get(place.area)

    created = store.create_place(payload)
    await _broadcast("places_updated", {"action": "create", "id": created["id"], "area": created["area"]})

    msg = (
        "Place published to live discovery & map."
        if created["publication_status"] == "published"
        else "Place saved as a draft. Publish it from Curator Studio when verified."
    )
    return {"id": created["id"], "place": created, "message": msg}


@app.patch("/api/places/{place_id}")
async def update_place(place_id: str, updates: PlaceUpdate):
    payload = updates.model_dump(exclude_unset=True)
    if "area" in payload and payload["area"] not in AREAS:
        raise HTTPException(422, "Unsupported discovery area.")
    if "category" in payload and payload["category"] not in CATEGORIES:
        raise HTTPException(422, "Unsupported category.")
    if "publication_status" in payload and payload["publication_status"] not in {"draft", "published"}:
        raise HTTPException(422, "Invalid publication_status.")

    updated = store.update_place(place_id, payload)
    if not updated:
        raise HTTPException(404, "Place not found.")
    await _broadcast("places_updated", {"action": "update", "id": place_id})
    return {"place": updated, "message": "Place updated."}


@app.delete("/api/places/{place_id}")
async def delete_place(place_id: str):
    deleted = store.delete_place(place_id)
    if not deleted:
        raise HTTPException(404, "Place not found.")
    await _broadcast("places_updated", {"action": "delete", "id": place_id})
    return {"deleted": True, "id": place_id}


@app.post("/api/recommendations")
def recommend(prefs: Preferences):
    ranked = _score_candidates(prefs)
    return {
        "items": ranked[:30],
        "total": len(ranked),
        "scoring": "configurable rule-based preference engine",
        "source": store.backend_mode,
        "message": "Match scores indicate preference overlap across mood, companion, timing, proximity, and amenities.",
    }


@app.post("/api/itinerary")
def generate_itinerary(prefs: Preferences):
    ranked = _score_candidates(prefs)
    area_label = prefs.area or "Mumbai"

    if prefs.time_of_day == "Full day":
        slots = [
            ("Morning", "09:00 AM", "Ease into the day"),
            ("Afternoon", "01:30 PM", "Midday exploration & local flavour"),
            ("Evening", "05:30 PM", "Golden hour & wind-down"),
            ("Night", "08:30 PM", "Nighttime wrap-up"),
        ]
    elif prefs.time_of_day == "Morning":
        slots = [
            ("Morning", "08:00 AM", "Fresh early start"),
            ("Morning", "10:30 AM", "Late-morning stop"),
        ]
    elif prefs.time_of_day == "Afternoon":
        slots = [
            ("Afternoon", "12:30 PM", "Midday start"),
            ("Afternoon", "03:30 PM", "Afternoon wander"),
        ]
    elif prefs.time_of_day == "Night":
        slots = [
            ("Evening", "07:00 PM", "Evening warm-up"),
            ("Night", "09:15 PM", "Late-night highlight"),
        ]
    else:
        slots = [
            ("Afternoon", "04:00 PM", "Late-afternoon arrival"),
            ("Evening", "06:00 PM", "Golden hour & promenade"),
            ("Night", "08:00 PM", "Relaxed evening wrap-up"),
        ]

    used_ids: set[str] = set()
    stops: list[dict[str, Any]] = []

    for slot_name, suggested_time, slot_note in slots:
        chosen = None
        for cand in ranked:
            p = cand["place"]
            if p["id"] in used_ids:
                continue
            best_times = p.get("best_time_of_day", [])
            if not best_times or slot_name in best_times:
                chosen = cand
                break
        if not chosen:
            chosen = next((c for c in ranked if c["place"]["id"] not in used_ids), None)
        if chosen:
            used_ids.add(chosen["place"]["id"])
            stops.append(
                {
                    "slot": slot_name,
                    "suggested_time": suggested_time,
                    "note": slot_note,
                    "match_score": chosen["match_score"],
                    "why": chosen["why"],
                    "place": chosen["place"],
                }
            )

    return {
        "area": area_label,
        "time_of_day": prefs.time_of_day or "Evening",
        "companion": prefs.companion or "Friends",
        "moods": prefs.moods,
        "budget_label": prefs.budget_label or "No fixed budget",
        "stops": stops,
        "total_candidates": len(ranked),
        "note": "Suggested flow assembled from published discovery records.",
    }


@app.get("/api/plans")
def list_plans(x_vybe_client: str = Header(default="default")):
    items = store.list_plans(x_vybe_client)
    return {"items": items, "total": len(items)}


@app.post("/api/plans")
def create_plan(plan: PlanCreate, x_vybe_client: str = Header(default="default")):
    if plan.area not in AREAS and plan.area != "All":
        raise HTTPException(422, "Unsupported discovery area.")
    created = store.create_plan(x_vybe_client, plan.model_dump())
    return {"plan": created, "message": "Your outing plan has been saved."}


@app.delete("/api/plans/{plan_id}")
def delete_plan(plan_id: str, x_vybe_client: str = Header(default="default")):
    ok = store.delete_plan(plan_id, x_vybe_client)
    if not ok:
        raise HTTPException(404, "Plan not found.")
    return {"deleted": True, "id": plan_id}


@app.get("/api/wishlist")
def list_wishlist(x_vybe_client: str = Header(default="default")):
    items = store.list_wishlist(x_vybe_client)
    return {"items": items, "total": len(items)}


@app.post("/api/wishlist/toggle")
def toggle_wishlist(item: WishlistToggle, x_vybe_client: str = Header(default="default")):
    result = store.toggle_wishlist(x_vybe_client, item.model_dump())
    return result


@app.delete("/api/wishlist/{item_key}")
def remove_wishlist(item_key: str, x_vybe_client: str = Header(default="default")):
    items = store.remove_wishlist(x_vybe_client, item_key)
    return {"items": items, "total": len(items)}
