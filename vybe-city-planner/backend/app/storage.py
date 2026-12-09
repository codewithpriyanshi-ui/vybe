from copy import deepcopy
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import threading
import uuid
from typing import Any, Optional

from pymongo import MongoClient

from .data import SEED_PLACES

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
STORE_FILE = DATA_DIR / "vybe_store.json"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_doc(doc: dict[str, Any]) -> dict[str, Any]:
    out = deepcopy(doc)
    if "_id" in out:
        out["id"] = str(out.pop("_id"))
    return out


def _matches_place_filters(
    place: dict[str, Any],
    *,
    area: Optional[str] = None,
    category: Optional[str] = None,
    q: Optional[str] = None,
    mood: Optional[str] = None,
    companion: Optional[str] = None,
    status: str = "published",
    hidden_gems_only: bool = False,
) -> bool:
    if status != "all" and place.get("publication_status", "draft") != status:
        return False
    if area and place.get("area") != area:
        return False
    if category and place.get("category") != category:
        return False
    if hidden_gems_only and not place.get("is_hidden_gem"):
        return False
    if mood and mood not in place.get("supported_moods", []):
        return False
    if companion:
        supported = place.get("supported_companions", [])
        if supported and companion not in supported:
            return False
    if q:
        needle = q.strip().lower()
        haystack = " ".join(
            [
                place.get("name", ""),
                place.get("description", ""),
                place.get("locality") or "",
                place.get("area", ""),
                place.get("category", ""),
                " ".join(place.get("amenities", [])),
                " ".join(place.get("supported_moods", [])),
            ]
        ).lower()
        if needle not in haystack:
            return False
    return True


class VybeStore:
    """Unified persistence layer using MongoDB when configured, else a thread-safe local JSON store."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.client: Optional[MongoClient] = None
        self.db = None
        self.backend_mode = "local_json"
        self._connect_mongo()
        self._ensure_seeded()

    def _connect_mongo(self) -> None:
        uri = os.getenv("MONGODB_URI")
        if not uri:
            return
        try:
            client = MongoClient(uri, serverSelectionTimeoutMS=1500)
            client.admin.command("ping")
            self.client = client
            self.db = client[os.getenv("DATABASE_NAME", "vybe")]
            self.backend_mode = "mongodb"
            self.db.places.create_index([("area", 1), ("publication_status", 1)])
            self.db.places.create_index([("category", 1)])
            self.db.places.create_index([("name", "text"), ("description", "text")])
            self.db.places.create_index([("coordinates", "2dsphere")], sparse=True)
            self.db.places.create_index([("price_min", 1), ("price_max", 1)])
            self.db.plans.create_index([("client_id", 1), ("created_at", -1)])
            self.db.wishlist.create_index([("client_id", 1)])
        except Exception:
            self.client = None
            self.db = None
            self.backend_mode = "local_json"

    def _read_json(self) -> dict[str, Any]:
        if not STORE_FILE.exists():
            return {"places": [], "plans": [], "wishlist": []}
        try:
            with STORE_FILE.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
            return {
                "places": data.get("places", []),
                "plans": data.get("plans", []),
                "wishlist": data.get("wishlist", []),
            }
        except Exception:
            return {"places": [], "plans": [], "wishlist": []}

    def _write_json(self, data: dict[str, Any]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        tmp = STORE_FILE.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=2, default=str)
        tmp.replace(STORE_FILE)

    def _ensure_seeded(self) -> None:
        now = _now_iso()
        if self.db is not None:
            existing_ids = {
                doc.get("id")
                for doc in self.db.places.find({}, {"id": 1})
                if doc.get("id")
            }
            missing = []
            for p in SEED_PLACES:
                if p["id"] not in existing_ids:
                    item = deepcopy(p)
                    item["created_at"] = now
                    item["updated_at"] = now
                    missing.append(item)
            if missing:
                self.db.places.insert_many(missing)
            return

        with self._lock:
            data = self._read_json()
            existing_by_id = {p.get("id"): idx for idx, p in enumerate(data["places"]) if p.get("id")}
            changed = False
            for p in SEED_PLACES:
                pid = p["id"]
                if pid not in existing_by_id:
                    item = deepcopy(p)
                    item["created_at"] = now
                    item["updated_at"] = now
                    data["places"].append(item)
                    changed = True
                else:
                    # Backfill coordinates if an earlier seed record lacked them
                    cur = data["places"][existing_by_id[pid]]
                    if not cur.get("coordinates") and p.get("coordinates"):
                        cur["coordinates"] = deepcopy(p["coordinates"])
                        changed = True
            if changed:
                self._write_json(data)

    # ---- Places ----

    def list_places(
        self,
        *,
        area: Optional[str] = None,
        category: Optional[str] = None,
        q: Optional[str] = None,
        mood: Optional[str] = None,
        companion: Optional[str] = None,
        status: str = "published",
        hidden_gems_only: bool = False,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        if self.db is not None:
            query: dict[str, Any] = {}
            if status != "all":
                query["publication_status"] = status
            if area:
                query["area"] = area
            if category:
                query["category"] = category
            if hidden_gems_only:
                query["is_hidden_gem"] = True
            if mood:
                query["supported_moods"] = mood
            if companion:
                query["$or"] = [
                    {"supported_companions": {"$exists": False}},
                    {"supported_companions": {"$size": 0}},
                    {"supported_companions": companion},
                ]
            docs = [_normalize_doc(d) for d in self.db.places.find(query).limit(min(limit, 500))]
            if q:
                docs = [d for d in docs if _matches_place_filters(d, q=q, status="all")]
            return docs[:limit]

        with self._lock:
            places = self._read_json()["places"]
        filtered = [
            deepcopy(p)
            for p in places
            if _matches_place_filters(
                p,
                area=area,
                category=category,
                q=q,
                mood=mood,
                companion=companion,
                status=status,
                hidden_gems_only=hidden_gems_only,
            )
        ]
        return filtered[:limit]

    def get_place(self, place_id: str) -> Optional[dict[str, Any]]:
        if self.db is not None:
            doc = self.db.places.find_one({"id": place_id})
            if not doc:
                try:
                    from bson import ObjectId

                    doc = self.db.places.find_one({"_id": ObjectId(place_id)})
                except Exception:
                    doc = None
            return _normalize_doc(doc) if doc else None

        with self._lock:
            for p in self._read_json()["places"]:
                if p.get("id") == place_id:
                    return deepcopy(p)
        return None

    def create_place(self, payload: dict[str, Any]) -> dict[str, Any]:
        now = _now_iso()
        doc = deepcopy(payload)
        doc["id"] = doc.get("id") or f"place-{uuid.uuid4().hex[:10]}"
        doc["created_at"] = now
        doc["updated_at"] = now
        if doc.get("publication_status") == "published" and not doc.get("last_verified_at"):
            doc["last_verified_at"] = now

        if self.db is not None:
            self.db.places.insert_one(deepcopy(doc))
            return doc

        with self._lock:
            data = self._read_json()
            data["places"].insert(0, doc)
            self._write_json(data)
        return deepcopy(doc)

    def update_place(self, place_id: str, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
        clean = {k: v for k, v in updates.items() if v is not None}
        clean["updated_at"] = _now_iso()
        if clean.get("publication_status") == "published" and "last_verified_at" not in clean:
            clean["last_verified_at"] = _now_iso()

        if self.db is not None:
            res = self.db.places.find_one_and_update(
                {"id": place_id},
                {"$set": clean},
                return_document=True,
            )
            if not res:
                try:
                    from bson import ObjectId

                    res = self.db.places.find_one_and_update(
                        {"_id": ObjectId(place_id)},
                        {"$set": clean},
                        return_document=True,
                    )
                except Exception:
                    res = None
            return _normalize_doc(res) if res else None

        with self._lock:
            data = self._read_json()
            for idx, p in enumerate(data["places"]):
                if p.get("id") == place_id:
                    data["places"][idx].update(clean)
                    self._write_json(data)
                    return deepcopy(data["places"][idx])
        return None

    def delete_place(self, place_id: str) -> bool:
        if self.db is not None:
            res = self.db.places.delete_one({"id": place_id})
            if res.deleted_count == 0:
                try:
                    from bson import ObjectId

                    res = self.db.places.delete_one({"_id": ObjectId(place_id)})
                except Exception:
                    return False
            return res.deleted_count > 0

        with self._lock:
            data = self._read_json()
            before = len(data["places"])
            data["places"] = [p for p in data["places"] if p.get("id") != place_id]
            if len(data["places"]) != before:
                self._write_json(data)
                return True
        return False

    def stats(self) -> dict[str, Any]:
        all_places = self.list_places(status="all", limit=1000)
        published = [p for p in all_places if p.get("publication_status") == "published"]
        drafts = [p for p in all_places if p.get("publication_status") == "draft"]
        by_area: dict[str, int] = {}
        by_category: dict[str, int] = {}
        for p in published:
            by_area[p["area"]] = by_area.get(p["area"], 0) + 1
            by_category[p["category"]] = by_category.get(p["category"], 0) + 1
        return {
            "total": len(all_places),
            "published": len(published),
            "drafts": len(drafts),
            "by_area": by_area,
            "by_category": by_category,
        }

    # ---- Plans ----

    def list_plans(self, client_id: str = "default") -> list[dict[str, Any]]:
        if self.db is not None:
            docs = list(self.db.plans.find({"client_id": client_id}).sort("created_at", -1).limit(100))
            return [_normalize_doc(d) for d in docs]

        with self._lock:
            plans = [deepcopy(p) for p in self._read_json()["plans"] if p.get("client_id") == client_id]
        plans.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return plans

    def create_plan(self, client_id: str, plan: dict[str, Any]) -> dict[str, Any]:
        doc = deepcopy(plan)
        doc["id"] = doc.get("id") or f"plan-{uuid.uuid4().hex[:10]}"
        doc["client_id"] = client_id
        doc["created_at"] = _now_iso()

        if self.db is not None:
            self.db.plans.insert_one(deepcopy(doc))
            return doc

        with self._lock:
            data = self._read_json()
            data["plans"].insert(0, doc)
            self._write_json(data)
        return deepcopy(doc)

    def delete_plan(self, plan_id: str, client_id: str = "default") -> bool:
        if self.db is not None:
            res = self.db.plans.delete_one({"id": plan_id, "client_id": client_id})
            return res.deleted_count > 0

        with self._lock:
            data = self._read_json()
            before = len(data["plans"])
            data["plans"] = [
                p for p in data["plans"] if not (p.get("id") == plan_id and p.get("client_id") == client_id)
            ]
            if len(data["plans"]) != before:
                self._write_json(data)
                return True
        return False

    # ---- Wishlist ----

    def list_wishlist(self, client_id: str = "default") -> list[dict[str, Any]]:
        if self.db is not None:
            docs = list(self.db.wishlist.find({"client_id": client_id}).sort("saved_at", -1).limit(200))
            return [_normalize_doc(d) for d in docs]

        with self._lock:
            items = [deepcopy(w) for w in self._read_json()["wishlist"] if w.get("client_id") == client_id]
        items.sort(key=lambda x: x.get("saved_at", ""), reverse=True)
        return items

    def toggle_wishlist(self, client_id: str, item: dict[str, Any]) -> dict[str, Any]:
        key = item.get("item_key") or item.get("place_id") or item.get("name")
        if not key:
            raise ValueError("item_key or name is required")

        if self.db is not None:
            existing = self.db.wishlist.find_one({"client_id": client_id, "item_key": key})
            if existing:
                self.db.wishlist.delete_one({"_id": existing["_id"]})
                return {"saved": False, "items": self.list_wishlist(client_id)}
            doc = {
                "id": f"wish-{uuid.uuid4().hex[:10]}",
                "client_id": client_id,
                "item_key": key,
                "place_id": item.get("place_id"),
                "name": item.get("name") or key,
                "area": item.get("area"),
                "category": item.get("category"),
                "saved_at": _now_iso(),
            }
            self.db.wishlist.insert_one(doc)
            return {"saved": True, "items": self.list_wishlist(client_id)}

        with self._lock:
            data = self._read_json()
            existing_idx = next(
                (
                    i
                    for i, w in enumerate(data["wishlist"])
                    if w.get("client_id") == client_id and w.get("item_key") == key
                ),
                None,
            )
            if existing_idx is not None:
                data["wishlist"].pop(existing_idx)
                self._write_json(data)
                saved = False
            else:
                data["wishlist"].insert(
                    0,
                    {
                        "id": f"wish-{uuid.uuid4().hex[:10]}",
                        "client_id": client_id,
                        "item_key": key,
                        "place_id": item.get("place_id"),
                        "name": item.get("name") or key,
                        "area": item.get("area"),
                        "category": item.get("category"),
                        "saved_at": _now_iso(),
                    },
                )
                self._write_json(data)
                saved = True
        return {"saved": saved, "items": self.list_wishlist(client_id)}

    def remove_wishlist(self, client_id: str, item_key: str) -> list[dict[str, Any]]:
        if self.db is not None:
            self.db.wishlist.delete_one({"client_id": client_id, "item_key": item_key})
            return self.list_wishlist(client_id)

        with self._lock:
            data = self._read_json()
            data["wishlist"] = [
                w for w in data["wishlist"] if not (w.get("client_id") == client_id and w.get("item_key") == item_key)
            ]
            self._write_json(data)
        return self.list_wishlist(client_id)
