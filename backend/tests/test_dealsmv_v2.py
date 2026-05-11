"""DealsMV iteration 2 tests: upload endpoint, /api/files, PUT /api/deals/{id} (edit)."""
import io
import os
import struct
import uuid
import zlib
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://urgent-deals-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@dealsmv.com"
ADMIN_PASSWORD = "admin123"


def _png_bytes(width=2, height=2, color=(255, 0, 0)):
    """Build a minimal valid PNG image in memory."""
    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    raw = b""
    for _ in range(height):
        raw += b"\x00" + bytes(color) * width
    idat = zlib.compress(raw)
    return sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def _session():
    s = requests.Session()
    s.headers.update({"Accept": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_session():
    s = _session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    return s


@pytest.fixture(scope="module")
def user_session():
    s = _session()
    email = f"upl_{uuid.uuid4().hex[:8]}@dealsmv.com"
    r = s.post(
        f"{API}/auth/register",
        json={"name": "Up Test", "email": email, "phone": "+1 555 000 1111", "password": "secret123"},
    )
    assert r.status_code == 200, r.text
    s.email = email  # type: ignore
    return s


@pytest.fixture(scope="module")
def other_user_session():
    s = _session()
    email = f"oth_{uuid.uuid4().hex[:8]}@dealsmv.com"
    r = s.post(
        f"{API}/auth/register",
        json={"name": "Other", "email": email, "phone": "+1 555 000 2222", "password": "secret123"},
    )
    assert r.status_code == 200, r.text
    return s


# ---------- Upload Tests ----------
class TestUpload:
    uploaded_url = None
    uploaded_path = None

    def test_upload_requires_auth(self):
        files = {"file": ("a.png", _png_bytes(), "image/png")}
        r = requests.post(f"{API}/upload", files=files)
        assert r.status_code == 401

    def test_upload_png_succeeds(self, user_session):
        files = {"file": ("tiny.png", _png_bytes(), "image/png")}
        r = user_session.post(f"{API}/upload", files=files)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "path" in data and "url" in data
        assert data["url"].startswith("/api/files/")
        assert data["url"].endswith(".png")
        TestUpload.uploaded_url = data["url"]
        TestUpload.uploaded_path = data["path"]

    def test_upload_rejects_unsupported_type(self, user_session):
        files = {"file": ("bad.txt", b"hello world", "text/plain")}
        r = user_session.post(f"{API}/upload", files=files)
        assert r.status_code == 400
        assert "unsupported" in r.json()["detail"].lower() or "type" in r.json()["detail"].lower()

    def test_upload_rejects_too_large(self, user_session):
        big = b"\x00" * (8 * 1024 * 1024 + 100)
        files = {"file": ("big.png", big, "image/png")}
        r = user_session.post(f"{API}/upload", files=files)
        assert r.status_code == 413

    def test_files_get_serves_image(self):
        assert TestUpload.uploaded_url, "upload must succeed first"
        r = requests.get(f"{BASE_URL}{TestUpload.uploaded_url}")
        assert r.status_code == 200
        assert r.headers.get("content-type", "").startswith("image/")
        assert r.content.startswith(b"\x89PNG")

    def test_files_get_404_for_missing(self):
        r = requests.get(f"{API}/files/dealsmv/uploads/does/not/exist.png")
        assert r.status_code == 404


# ---------- Edit Deal (PUT) Tests ----------
class TestEditDeal:
    deal_id = None

    def test_create_deal_for_edit(self, user_session):
        payload = {
            "title": "TEST Edit Deal Original",
            "description": "Original description",
            "price": 100.0,
            "category": "Electronics",
            "tags": ["HOT"],
            "image_url": "https://example.com/orig.jpg",
        }
        r = user_session.post(f"{API}/deals", json=payload)
        assert r.status_code == 200, r.text
        TestEditDeal.deal_id = r.json()["id"]

    def test_put_requires_auth(self):
        r = requests.put(
            f"{API}/deals/{TestEditDeal.deal_id}",
            json={"title": "x", "description": "y", "category": "Electronics", "tags": []},
        )
        assert r.status_code == 401

    def test_put_404_for_missing(self, user_session):
        r = user_session.put(
            f"{API}/deals/nonexistent-deal-id",
            json={"title": "x", "description": "y", "category": "Electronics", "tags": []},
        )
        assert r.status_code == 404

    def test_put_403_for_non_owner(self, other_user_session):
        r = other_user_session.put(
            f"{API}/deals/{TestEditDeal.deal_id}",
            json={"title": "h4ck", "description": "y", "category": "Electronics", "tags": []},
        )
        assert r.status_code == 403

    def test_put_invalid_category(self, user_session):
        r = user_session.put(
            f"{API}/deals/{TestEditDeal.deal_id}",
            json={"title": "x", "description": "y", "category": "NOT_A_CATEGORY", "tags": []},
        )
        assert r.status_code == 400

    def test_put_owner_updates_fields(self, user_session):
        new_payload = {
            "title": "TEST Edit Deal UPDATED",
            "description": "Now updated text",
            "price": 250.5,
            "category": "Furniture",
            "tags": ["URGENT", "OFFER"],
            "image_url": "/api/files/dealsmv/uploads/x/y.png",
        }
        r = user_session.put(f"{API}/deals/{TestEditDeal.deal_id}", json=new_payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["title"] == new_payload["title"]
        assert d["description"] == new_payload["description"]
        assert d["price"] == 250.5
        assert d["category"] == "Furniture"
        assert set(d["tags"]) == {"URGENT", "OFFER"}
        assert d["image_url"] == new_payload["image_url"]
        assert "_id" not in d

        # verify persistence
        r2 = requests.get(f"{API}/deals/{TestEditDeal.deal_id}")
        assert r2.status_code == 200
        fetched = r2.json()
        assert fetched["title"] == new_payload["title"]
        assert fetched["category"] == "Furniture"
        assert "_id" not in fetched

    def test_admin_can_edit_any_deal(self, admin_session):
        r = admin_session.put(
            f"{API}/deals/{TestEditDeal.deal_id}",
            json={
                "title": "TEST Edit Deal ADMIN-EDITED",
                "description": "Admin override",
                "price": 1.0,
                "category": "Other",
                "tags": [],
            },
        )
        assert r.status_code == 200, r.text
        assert r.json()["title"] == "TEST Edit Deal ADMIN-EDITED"
        assert r.json()["category"] == "Other"

    def test_cleanup_delete(self, user_session):
        r = user_session.delete(f"{API}/deals/{TestEditDeal.deal_id}")
        assert r.status_code == 200


# ---------- Regression: existing flows still work ----------
class TestRegression:
    def test_admin_dealsmv_login(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "admin"

    def test_legacy_admin_login(self):
        r = requests.post(
            f"{API}/auth/login",
            json={"email": "admin@dealsconnect.com", "password": "admin123"},
        )
        assert r.status_code == 200

    def test_list_deals_public(self):
        # Updated for iteration_3: response is {items,total,has_more}
        r = requests.get(f"{API}/deals")
        assert r.status_code == 200
        body = r.json()
        assert isinstance(body, dict)
        assert "items" in body and "total" in body and "has_more" in body

    def test_categories_meta(self):
        r = requests.get(f"{API}/meta/categories")
        assert r.status_code == 200
        data = r.json()
        assert "Electronics" in data["categories"]
