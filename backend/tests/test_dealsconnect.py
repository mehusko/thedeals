"""DealsConnect backend tests: auth, meta, deals CRUD, authorization."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or "https://urgent-deals-1.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@dealsconnect.com"
ADMIN_PASSWORD = "admin123"


def new_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_session():
    s = new_session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    return s


@pytest.fixture(scope="module")
def user_session():
    s = new_session()
    email = f"test_{uuid.uuid4().hex[:8]}@dealsconnect.com"
    payload = {
        "name": "Test User",
        "email": email,
        "phone": "+1 555 000 1234",
        "password": "testpass123",
    }
    r = s.post(f"{API}/auth/register", json=payload)
    assert r.status_code == 200, f"Register failed: {r.status_code} {r.text}"
    s.email = email  # type: ignore
    s.password = "testpass123"  # type: ignore
    return s


# ---------- Auth tests ----------
class TestAuth:
    def test_register_creates_user_and_sets_cookie(self):
        s = new_session()
        email = f"test_{uuid.uuid4().hex[:8]}@dealsconnect.com"
        r = s.post(f"{API}/auth/register", json={
            "name": "Reg Test",
            "email": email,
            "phone": "+1 555 111 2222",
            "password": "secret123",
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "user" in data and "token" in data
        assert data["user"]["email"] == email
        assert data["user"]["role"] == "user"
        assert "id" in data["user"]
        assert "_id" not in data["user"]
        assert "access_token" in s.cookies, f"cookie not set: {dict(s.cookies)}"

        # me works using cookie
        r2 = s.get(f"{API}/auth/me")
        assert r2.status_code == 200
        me = r2.json()
        assert me["email"] == email
        assert "_id" not in me

    def test_register_duplicate_returns_400(self, user_session):
        r = new_session().post(f"{API}/auth/register", json={
            "name": "Dup",
            "email": user_session.email,  # type: ignore
            "phone": "+1 555 111 2222",
            "password": "anything123",
        })
        assert r.status_code == 400
        assert "already" in r.json()["detail"].lower()

    def test_admin_login_works(self):
        s = new_session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["user"]["email"] == ADMIN_EMAIL
        assert data["user"]["role"] == "admin"
        assert "access_token" in s.cookies

    def test_login_invalid_password_returns_401(self):
        r = new_session().post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrongpass"})
        assert r.status_code == 401

    def test_me_without_cookie_returns_401(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_logout_clears_cookie(self, admin_session):
        # Use a fresh session to avoid affecting other tests
        s = new_session()
        s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert "access_token" in s.cookies
        r = s.post(f"{API}/auth/logout")
        assert r.status_code == 200
        # After logout, /me should be unauthorized
        r2 = s.get(f"{API}/auth/me")
        assert r2.status_code == 401


# ---------- Meta ----------
class TestMeta:
    def test_categories(self):
        r = requests.get(f"{API}/meta/categories")
        assert r.status_code == 200
        data = r.json()
        assert "Electronics" in data["categories"]
        assert "Other" in data["categories"]
        assert set(["HOT", "URGENT", "EMERGENCY", "EXCHANGE", "OFFER"]).issubset(set(data["tags"]))


# ---------- Deals ----------
class TestDeals:
    created_deal_id = None

    def test_create_deal_requires_auth(self):
        r = requests.post(f"{API}/deals", json={"title": "x", "description": "y", "category": "Electronics"})
        assert r.status_code == 401

    def test_create_deal(self, user_session):
        payload = {
            "title": "TEST iPhone 14 Pro 128GB",
            "description": "Mint condition, with box and charger.",
            "price": 699.0,
            "contact_phone": "+1 555 000 9999",
            "contact_email": "seller@example.com",
            "image_url": "https://example.com/img.jpg",
            "category": "Electronics",
            "tags": ["HOT", "URGENT"],
        }
        r = user_session.post(f"{API}/deals", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["title"] == payload["title"]
        assert d["category"] == "Electronics"
        assert set(d["tags"]) == {"HOT", "URGENT"}
        assert "id" in d
        assert "_id" not in d
        TestDeals.created_deal_id = d["id"]

        # GET to verify persistence
        r2 = requests.get(f"{API}/deals/{d['id']}")
        assert r2.status_code == 200
        fetched = r2.json()
        assert fetched["title"] == payload["title"]
        assert "_id" not in fetched

    def test_list_deals_public(self):
        # Updated for iteration_3: response shape is {items,total,has_more}; raise limit to cover seeded deal
        r = requests.get(f"{API}/deals", params={"limit": 60})
        assert r.status_code == 200
        body = r.json()
        assert isinstance(body, dict)
        assert "items" in body and "total" in body and "has_more" in body
        deals = body["items"]
        assert any(d["id"] == TestDeals.created_deal_id for d in deals)
        for d in deals:
            assert "_id" not in d

    def test_filter_by_category_and_tag(self):
        r = requests.get(f"{API}/deals", params={"category": "Electronics", "tag": "HOT", "limit": 60})
        assert r.status_code == 200
        deals = r.json()["items"]
        assert all(d["category"] == "Electronics" and "HOT" in d["tags"] for d in deals)
        assert any(d["id"] == TestDeals.created_deal_id for d in deals)

    def test_search_query(self):
        r = requests.get(f"{API}/deals", params={"q": "iphone", "limit": 60})
        assert r.status_code == 200
        deals = r.json()["items"]
        assert any(d["id"] == TestDeals.created_deal_id for d in deals)
        # all results should match (case-insensitive)
        for d in deals:
            assert "iphone" in d["title"].lower() or "iphone" in d["description"].lower()

    def test_get_deal_not_found(self):
        r = requests.get(f"{API}/deals/nonexistent-id-xyz")
        assert r.status_code == 404

    def test_my_deals_requires_auth(self):
        r = requests.get(f"{API}/deals/mine")
        assert r.status_code == 401

    def test_my_deals(self, user_session):
        r = user_session.get(f"{API}/deals/mine")
        assert r.status_code == 200
        deals = r.json()
        assert any(d["id"] == TestDeals.created_deal_id for d in deals)

    def test_create_deal_invalid_category(self, user_session):
        r = user_session.post(f"{API}/deals", json={
            "title": "x", "description": "y", "category": "INVALID_CAT"
        })
        assert r.status_code == 400

    def test_delete_non_owner_403(self, admin_session, user_session):
        # admin is not owner... but admin role bypasses. Use a different user.
        other = new_session()
        email = f"other_{uuid.uuid4().hex[:8]}@dealsconnect.com"
        other.post(f"{API}/auth/register", json={
            "name": "Other", "email": email, "phone": "+1", "password": "secret123",
        })
        r = other.delete(f"{API}/deals/{TestDeals.created_deal_id}")
        assert r.status_code == 403

    def test_delete_owner_success(self, user_session):
        r = user_session.delete(f"{API}/deals/{TestDeals.created_deal_id}")
        assert r.status_code == 200
        # verify removed
        r2 = requests.get(f"{API}/deals/{TestDeals.created_deal_id}")
        assert r2.status_code == 404
