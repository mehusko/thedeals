"""DealsMV iteration 3 tests: pagination + deal expiry (auto-archive)."""
import os
import uuid
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://urgent-deals-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@dealsmv.com"
ADMIN_PASSWORD = "admin123"


def _session():
    s = requests.Session()
    s.headers.update({"Accept": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_session():
    s = _session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return s


@pytest.fixture(scope="module")
def user_session():
    s = _session()
    email = f"v3_{uuid.uuid4().hex[:8]}@dealsmv.com"
    r = s.post(
        f"{API}/auth/register",
        json={"name": "V3 User", "email": email, "phone": "+1 555 000 0003", "password": "secret123"},
    )
    assert r.status_code == 200, r.text
    return s


# ---------- Response Shape ----------
class TestResponseShape:
    def test_list_returns_object_with_items_total_has_more(self):
        r = requests.get(f"{API}/deals")
        assert r.status_code == 200
        body = r.json()
        assert isinstance(body, dict)
        for k in ("items", "total", "has_more"):
            assert k in body, f"missing key {k}"
        assert isinstance(body["items"], list)
        assert isinstance(body["total"], int)
        assert isinstance(body["has_more"], bool)

    def test_default_limit_is_12(self):
        r = requests.get(f"{API}/deals")
        assert r.status_code == 200
        body = r.json()
        # items length capped at 12 unless fewer deals exist
        assert len(body["items"]) <= 12
        if body["total"] >= 12:
            assert len(body["items"]) == 12


# ---------- Pagination ----------
class TestPagination:
    @pytest.fixture(scope="class", autouse=True)
    def seed(self, user_session):
        # ensure enough non-expired deals for pagination tests (>= 14)
        body = requests.get(f"{API}/deals", params={"limit": 60}).json()
        total = body["total"]
        ids = []
        target = 14
        if total < target:
            for i in range(target - total):
                r = user_session.post(f"{API}/deals", json={
                    "title": f"TEST v3 pagination {i} {uuid.uuid4().hex[:6]}",
                    "description": "Pagination seed",
                    "category": "Other",
                    "tags": [],
                })
                assert r.status_code == 200, r.text
                ids.append(r.json()["id"])
        yield
        for did in ids:
            user_session.delete(f"{API}/deals/{did}")

    def test_skip_limit_pagination(self):
        r1 = requests.get(f"{API}/deals", params={"skip": 0, "limit": 12})
        r2 = requests.get(f"{API}/deals", params={"skip": 12, "limit": 12})
        assert r1.status_code == 200 and r2.status_code == 200
        b1, b2 = r1.json(), r2.json()
        assert b1["total"] == b2["total"]
        assert len(b1["items"]) == 12
        # disjoint
        ids1 = {d["id"] for d in b1["items"]}
        ids2 = {d["id"] for d in b2["items"]}
        assert ids1.isdisjoint(ids2)
        # has_more reflects remaining
        assert b1["has_more"] == (b1["total"] > 12)
        expected_more_p2 = b2["total"] > (12 + len(b2["items"]))
        assert b2["has_more"] == expected_more_p2

    def test_limit_cap_60_enforced(self):
        r = requests.get(f"{API}/deals", params={"limit": 61})
        assert r.status_code == 422  # FastAPI Query validation

    def test_negative_skip_rejected(self):
        r = requests.get(f"{API}/deals", params={"skip": -1})
        assert r.status_code == 422

    def test_limit_zero_rejected(self):
        r = requests.get(f"{API}/deals", params={"limit": 0})
        assert r.status_code == 422


# ---------- Expiry ----------
class TestExpiry:
    expired_id = None
    future_id = None
    null_id = None

    def test_create_with_expires_at_future(self, user_session):
        future = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
        r = user_session.post(f"{API}/deals", json={
            "title": "TEST v3 future-expiry",
            "description": "x",
            "category": "Other",
            "tags": [],
            "expires_at": future,
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["expires_at"] is not None
        assert d["is_expired"] is False
        TestExpiry.future_id = d["id"]

    def test_create_with_expires_at_past(self, user_session):
        past = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
        r = user_session.post(f"{API}/deals", json={
            "title": "TEST v3 already-expired",
            "description": "x",
            "category": "Other",
            "tags": [],
            "expires_at": past,
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["is_expired"] is True
        TestExpiry.expired_id = d["id"]

    def test_create_without_expires_at_stores_null(self, user_session):
        r = user_session.post(f"{API}/deals", json={
            "title": "TEST v3 no-expiry",
            "description": "x",
            "category": "Other",
            "tags": [],
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d.get("expires_at") is None
        assert d["is_expired"] is False
        TestExpiry.null_id = d["id"]

    def test_public_list_filters_expired(self):
        # walk all pages and confirm expired_id is not present
        skip = 0
        found = False
        seen_total = None
        for _ in range(20):  # safety bound
            r = requests.get(f"{API}/deals", params={"skip": skip, "limit": 60})
            assert r.status_code == 200
            body = r.json()
            seen_total = body["total"]
            for d in body["items"]:
                if d["id"] == TestExpiry.expired_id:
                    found = True
                # no item in default listing should be expired
                assert d.get("is_expired") is False, f"expired deal leaked: {d['id']}"
            if not body["has_more"]:
                break
            skip += 60
        assert not found, "expired deal should NOT appear in default listing"
        assert seen_total is not None

    def test_include_expired_param_returns_expired(self):
        # search via title to narrow result set
        r = requests.get(f"{API}/deals", params={"include_expired": "true", "q": "TEST v3 already-expired", "limit": 60})
        assert r.status_code == 200
        ids = [d["id"] for d in r.json()["items"]]
        assert TestExpiry.expired_id in ids

    def test_null_expiry_always_returned(self):
        r = requests.get(f"{API}/deals", params={"q": "TEST v3 no-expiry", "limit": 60})
        assert r.status_code == 200
        ids = [d["id"] for d in r.json()["items"]]
        assert TestExpiry.null_id in ids

    def test_get_expired_deal_returns_200_with_flag(self):
        r = requests.get(f"{API}/deals/{TestExpiry.expired_id}")
        assert r.status_code == 200
        d = r.json()
        assert d["is_expired"] is True
        assert d["expires_at"] is not None

    def test_get_future_deal_is_expired_false(self):
        r = requests.get(f"{API}/deals/{TestExpiry.future_id}")
        assert r.status_code == 200
        assert r.json()["is_expired"] is False

    def test_my_deals_includes_expired(self, user_session):
        r = user_session.get(f"{API}/deals/mine")
        assert r.status_code == 200
        deals = r.json()
        assert isinstance(deals, list)
        ids = {d["id"] for d in deals}
        assert TestExpiry.expired_id in ids, "expired deal must appear in owner's /deals/mine"
        assert TestExpiry.future_id in ids
        # is_expired flag honored
        by_id = {d["id"]: d for d in deals}
        assert by_id[TestExpiry.expired_id]["is_expired"] is True
        assert by_id[TestExpiry.future_id]["is_expired"] is False

    def test_put_can_update_expires_at(self, user_session):
        new_exp = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        r = user_session.put(f"{API}/deals/{TestExpiry.expired_id}", json={
            "title": "TEST v3 already-expired",
            "description": "x",
            "category": "Other",
            "tags": [],
            "expires_at": new_exp,
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["is_expired"] is False
        assert d["expires_at"] is not None

    def test_put_can_clear_expires_at(self, user_session):
        r = user_session.put(f"{API}/deals/{TestExpiry.future_id}", json={
            "title": "TEST v3 future-expiry",
            "description": "x",
            "category": "Other",
            "tags": [],
            "expires_at": None,
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d.get("expires_at") is None
        assert d["is_expired"] is False

    def test_cleanup(self, user_session):
        for did in (TestExpiry.expired_id, TestExpiry.future_id, TestExpiry.null_id):
            if did:
                user_session.delete(f"{API}/deals/{did}")
