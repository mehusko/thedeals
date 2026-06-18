from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
import requests
from datetime import datetime, timezone, timedelta
from typing import List, Optional

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Query, UploadFile, File
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"

# ---------- Object Storage (Emergent) ----------
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "dealsmv"
storage_key: Optional[str] = None

MIME_TYPES = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp",
}

def init_storage() -> Optional[str]:
    global storage_key
    if storage_key:
        return storage_key
    if not EMERGENT_KEY:
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        return storage_key
    except Exception as e:
        logging.error(f"Storage init failed: {e}")
        return None


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage not available")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120,
    )
    if resp.status_code == 403:
        # Refresh key once
        global storage_key
        storage_key = None
        key = init_storage()
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data, timeout=120,
        )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage not available")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60,
    )
    if resp.status_code == 403:
        global storage_key
        storage_key = None
        key = init_storage()
        resp = requests.get(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key}, timeout=60,
        )
    if resp.status_code == 404:
        raise HTTPException(status_code=404, detail="File not found")
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

app = FastAPI(title="thedealsmv API")
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class UserRegister(BaseModel):
    name: str
    email: EmailStr
    phone: str
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    phone: str
    role: str = "user"
    created_at: datetime


class DealCreate(BaseModel):
    title: str
    description: str
    price: Optional[float] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    image_url: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    category: str
    tags: List[str] = Field(default_factory=list)
    expires_at: Optional[datetime] = None


class Deal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    price: Optional[float] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    image_url: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    category: str
    tags: List[str] = Field(default_factory=list)
    user_id: str
    user_name: str
    created_at: datetime
    expires_at: Optional[datetime] = None
    is_expired: bool = False


class DealList(BaseModel):
    items: List[Deal]
    total: int
    has_more: bool


CATEGORIES = ["Land", "Real Estate", "Guest House", "Electronics", "Furniture", "Fashion", "Vehicles", "Services", "Books", "Food", "Other"]
VALID_TAGS = ["HOT", "URGENT", "EMERGENCY", "EXCHANGE", "OFFER"]


# ---------- Helpers ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7 * 24 * 60 * 60,
        path="/",
    )


def user_to_public(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "name": doc["name"],
        "email": doc["email"],
        "phone": doc.get("phone", ""),
        "role": doc.get("role", "user"),
        "created_at": doc["created_at"] if isinstance(doc["created_at"], datetime) else datetime.fromisoformat(doc["created_at"]),
    }


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---------- Auth Endpoints ----------
@api_router.post("/auth/register")
async def register(payload: UserRegister, response: Response):
    email = payload.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    doc = {
        "id": user_id,
        "name": payload.name.strip(),
        "email": email,
        "phone": payload.phone.strip(),
        "password_hash": hash_password(payload.password),
        "role": "user",
        "created_at": now.isoformat(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {"user": user_to_public(doc), "token": token}


@api_router.post("/auth/login")
async def login(payload: UserLogin, response: Response):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], email)
    set_auth_cookie(response, token)
    return {"user": user_to_public(user), "token": token}


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me")
async def me(current=Depends(get_current_user)):
    return user_to_public(current)


# ---------- Meta Endpoints ----------
@api_router.get("/meta/categories")
async def categories():
    return {
        "categories": CATEGORIES,
        "tags": VALID_TAGS,
        "max_images_per_deal": MAX_IMAGES_PER_DEAL,
        "max_upload_bytes": MAX_UPLOAD_BYTES,
    }


# ---------- Deal Endpoints ----------
MAX_IMAGES_PER_DEAL = 8
MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 8 MB


def _normalize_images(payload_images: List[str], payload_image_url: Optional[str]) -> tuple[List[str], Optional[str]]:
    """Return (images, image_url) after dedup + cap. image_url = first image for backward compat."""
    images: List[str] = []
    for u in (payload_images or []):
        if not u:
            continue
        u = u.strip()
        if u and u not in images:
            images.append(u)
    if not images and payload_image_url:
        u = payload_image_url.strip()
        if u:
            images = [u]
    images = images[:MAX_IMAGES_PER_DEAL]
    image_url = images[0] if images else None
    return images, image_url


def _hydrate_deal(d: dict) -> dict:
    """Parse datetime strings + add is_expired flag + ensure images field is populated."""
    if isinstance(d.get("created_at"), str):
        d["created_at"] = datetime.fromisoformat(d["created_at"])
    if isinstance(d.get("expires_at"), str):
        d["expires_at"] = datetime.fromisoformat(d["expires_at"])
    exp = d.get("expires_at")
    if exp is not None:
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
            d["expires_at"] = exp
        d["is_expired"] = exp <= datetime.now(timezone.utc)
    else:
        d["is_expired"] = False
    # Backward-compat for deals saved before multi-image support
    if not d.get("images"):
        d["images"] = [d["image_url"]] if d.get("image_url") else []
    return d


@api_router.get("/deals", response_model=DealList)
async def list_deals(
    category: Optional[str] = Query(None),
    tag: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(12, ge=1, le=60),
    include_expired: bool = Query(False),
):
    query: dict = {}
    if category and category != "All":
        query["category"] = category
    if tag and tag != "All":
        query["tags"] = tag.upper()
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    if not include_expired:
        now_iso = datetime.now(timezone.utc).isoformat()
        query["$and"] = query.get("$and", []) + [
            {"$or": [{"expires_at": None}, {"expires_at": {"$exists": False}}, {"expires_at": {"$gt": now_iso}}]}
        ]
    total = await db.deals.count_documents(query)
    cursor = db.deals.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    docs = [_hydrate_deal(d) for d in await cursor.to_list(limit)]
    return {"items": docs, "total": total, "has_more": skip + len(docs) < total}


@api_router.get("/deals/mine", response_model=List[Deal])
async def my_deals(current=Depends(get_current_user)):
    docs = await db.deals.find({"user_id": current["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [_hydrate_deal(d) for d in docs]


@api_router.get("/deals/{deal_id}", response_model=Deal)
async def get_deal(deal_id: str):
    doc = await db.deals.find_one({"id": deal_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Deal not found")
    return _hydrate_deal(doc)


@api_router.post("/deals", response_model=Deal)
async def create_deal(payload: DealCreate, current=Depends(get_current_user)):
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    cleaned_tags = []
    for t in payload.tags:
        tu = t.upper().strip()
        if tu in VALID_TAGS and tu not in cleaned_tags:
            cleaned_tags.append(tu)
    images, image_url = _normalize_images(payload.images, payload.image_url)
    deal_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    expires_iso = payload.expires_at.astimezone(timezone.utc).isoformat() if payload.expires_at else None
    doc = {
        "id": deal_id,
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "price": payload.price,
        "contact_phone": payload.contact_phone or current.get("phone"),
        "contact_email": payload.contact_email or current["email"],
        "image_url": image_url,
        "images": images,
        "category": payload.category,
        "tags": cleaned_tags,
        "user_id": current["id"],
        "user_name": current["name"],
        "created_at": now.isoformat(),
        "expires_at": expires_iso,
    }
    await db.deals.insert_one(doc)
    doc.pop("_id", None)
    return _hydrate_deal(doc)


@api_router.delete("/deals/{deal_id}")
async def delete_deal(deal_id: str, current=Depends(get_current_user)):
    doc = await db.deals.find_one({"id": deal_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Deal not found")
    if doc["user_id"] != current["id"] and current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    await db.deals.delete_one({"id": deal_id})
    return {"ok": True}


@api_router.put("/deals/{deal_id}", response_model=Deal)
async def update_deal(deal_id: str, payload: DealCreate, current=Depends(get_current_user)):
    doc = await db.deals.find_one({"id": deal_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Deal not found")
    if doc["user_id"] != current["id"] and current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    cleaned_tags = []
    for t in payload.tags:
        tu = t.upper().strip()
        if tu in VALID_TAGS and tu not in cleaned_tags:
            cleaned_tags.append(tu)
    images, image_url = _normalize_images(payload.images, payload.image_url)
    expires_iso = payload.expires_at.astimezone(timezone.utc).isoformat() if payload.expires_at else None
    update = {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "price": payload.price,
        "contact_phone": payload.contact_phone or doc.get("contact_phone"),
        "contact_email": payload.contact_email or doc.get("contact_email"),
        "image_url": image_url,
        "images": images,
        "category": payload.category,
        "tags": cleaned_tags,
        "expires_at": expires_iso,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.deals.update_one({"id": deal_id}, {"$set": update})
    updated = await db.deals.find_one({"id": deal_id}, {"_id": 0})
    return _hydrate_deal(updated)


# ---------- Upload Endpoints ----------

@api_router.post("/upload")
async def upload(file: UploadFile = File(...), current=Depends(get_current_user)):
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 8MB)")
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Empty file")
    filename = file.filename or "upload"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    if ext not in MIME_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported file type. Use JPG, PNG, GIF, or WEBP.")
    content_type = MIME_TYPES[ext]
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/uploads/{current['id']}/{file_id}.{ext}"
    result = put_object(path, data, content_type)
    stored_path = result["path"]
    await db.files.insert_one({
        "id": file_id,
        "storage_path": stored_path,
        "original_filename": filename,
        "content_type": content_type,
        "size": result.get("size", len(data)),
        "user_id": current["id"],
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"path": stored_path, "url": f"/api/files/{stored_path}"}


@api_router.get("/files/{path:path}")
async def download(path: str):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    data, content_type = get_object(path)
    return Response(
        content=data,
        media_type=record.get("content_type", content_type),
        headers={"Cache-Control": "public, max-age=86400"},
    )


# ---------- Startup ----------
@app.on_event("startup")
async def startup():
    # Init object storage (best effort)
    init_storage()
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.deals.create_index("id", unique=True)
    await db.deals.create_index("user_id")
    await db.deals.create_index("category")
    await db.deals.create_index("tags")
    await db.deals.create_index("expires_at")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@dealsconnect.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": "Admin",
            "email": admin_email,
            "phone": "",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    else:
        if not verify_password(admin_password, existing["password_hash"]):
            await db.users.update_one(
                {"email": admin_email},
                {"$set": {"password_hash": hash_password(admin_password)}},
            )


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


app.include_router(api_router)

# CORS - honor CORS_ORIGINS env var (comma-separated) or "*" for wildcard.
# Cookies require explicit origins; "*" disables credentials.
cors_origins_str = os.environ.get("CORS_ORIGINS", "*").strip()
frontend_url = os.environ.get("FRONTEND_URL", "").strip()

if cors_origins_str == "*":
    allowed_origins = ["*"]
    allow_credentials = False
else:
    allowed_origins = [o.strip() for o in cors_origins_str.split(",") if o.strip()]
    if frontend_url and frontend_url not in allowed_origins:
        allowed_origins.append(frontend_url)
    if "http://localhost:3000" not in allowed_origins:
        allowed_origins.append("http://localhost:3000")
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
