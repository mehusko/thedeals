"""DealsMV iteration 4 tests: multiple images per deal (gallery)."""
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@dealsmv.com"
ADMIN_PASSWORD = "admin123"


def _session():
    s = requests.Session()
    s.headers.update({"Accept": "application/json"})
    return s


@pytest.fixture(scope="module")
def user_session():
    s = _session()
    email = f"v4_{uuid.uuid4().hex[:8]}@dealsmv.com"
    r = s.post(
        f"{API}/auth/register",
        json={"name": "V4 User", "email": email, "phone": "+1 555 000 0004", "password": "secret123"},
    )
    assert r.status_code == 200, r.text
    return s


_created_ids: list = []


def _create_deal(sess, **overrides):
    body = {
        "title": f"TEST v4 {uuid.uuid4().hex[:6]}",
        "description": "v4 images test",
        "category": "Other",
        "tags": [],
    }
    body.update(overrides)
    r = sess.post(f"{API}/deals", json=body)
    assert r.status_code == 200, r.text
    d = r.json()
    _created_ids.append(d["id"])
    return d


@pytest.fixture(scope="module", autouse=True)
def cleanup(user_session):
    yield
    for did in _created_ids:
        try:
            user_session.delete(f"{API}/deals/{did}")
        except Exception:
            pass


# ---------- Create with images ----------
class TestCreateImages:
    def test_create_with_images_array(self, user_session):
        urls = [f"https://example.com/img{i}.jpg" for i in range(3)]
        d = _create_deal(user_session, images=urls)
        assert d["images"] == urls
        assert d["image_url"] == urls[0]

    def test_create_caps_at_8(self, user_session):
        urls = [f"https://example.com/cap{i}.jpg" for i in range(10)]
        d = _create_deal(user_session, images=urls)
        assert len(d["images"]) == 8
        assert d["images"] == urls[:8]
        assert d["image_url"] == urls[0]

    def test_create_dedupes_duplicates(self, user_session):
        dup_url = "https://example.com/dup.jpg"
        urls = [dup_url, "https://example.com/a.jpg", dup_url, "https://example.com/b.jpg", dup_url]
        d = _create_deal(user_session, images=urls)
        assert d["images"] == [dup_url, "https://example.com/a.jpg", "https://example.com/b.jpg"]
        assert d["image_url"] == dup_url

    def test_create_with_only_image_url_back_compat(self, user_session):
        d = _create_deal(user_session, image_url="https://example.com/legacy.jpg")
        assert d["image_url"] == "https://example.com/legacy.jpg"
        assert d["images"] == ["https://example.com/legacy.jpg"]

    def test_create_syncs_image_url_to_first(self, user_session):
        urls = ["https://example.com/first.jpg", "https://example.com/second.jpg"]
        d = _create_deal(user_session, images=urls, image_url="https://example.com/IGNORED.jpg")
        # When images provided, image_url should be images[0]
        assert d["image_url"] == urls[0]
        assert d["images"] == urls

    def test_create_with_empty_images_null_image_url(self, user_session):
        d = _create_deal(user_session, images=[], image_url=None)
        assert d["images"] == []
        assert d["image_url"] is None


# ---------- GET endpoints ----------
class TestGetImages:
    def test_get_returns_both_fields(self, user_session):
        urls = ["https://example.com/g1.jpg", "https://example.com/g2.jpg"]
        d = _create_deal(user_session, images=urls)
        r = requests.get(f"{API}/deals/{d['id']}")
        assert r.status_code == 200
        body = r.json()
        assert body["image_url"] == urls[0]
        assert body["images"] == urls

    def test_list_returns_images_array(self, user_session):
        urls = ["https://example.com/list1.jpg", "https://example.com/list2.jpg"]
        d = _create_deal(user_session, images=urls)
        r = requests.get(f"{API}/deals", params={"q": d["title"], "limit": 5})
        assert r.status_code == 200
        items = r.json()["items"]
        found = next((x for x in items if x["id"] == d["id"]), None)
        assert found is not None
        assert "images" in found
        assert found["images"] == urls

    def test_back_compat_hydration_image_url_only(self, user_session):
        """Simulate a legacy deal: write directly via creation with image_url only, then verify
        backend's _hydrate_deal still returns images=[image_url]."""
        d = _create_deal(user_session, image_url="https://example.com/legacy-only.jpg")
        # After creation, images field exists already because _normalize_images filled it.
        r = requests.get(f"{API}/deals/{d['id']}")
        assert r.status_code == 200
        body = r.json()
        assert body["images"] == ["https://example.com/legacy-only.jpg"]
        assert body["image_url"] == "https://example.com/legacy-only.jpg"


# ---------- PUT/update images ----------
class TestUpdateImages:
    def test_put_can_update_images(self, user_session):
        d = _create_deal(user_session, images=["https://example.com/u1.jpg"])
        new_urls = ["https://example.com/new1.jpg", "https://example.com/new2.jpg"]
        r = user_session.put(f"{API}/deals/{d['id']}", json={
            "title": d["title"],
            "description": d["description"],
            "category": "Other",
            "tags": [],
            "images": new_urls,
        })
        assert r.status_code == 200
        updated = r.json()
        assert updated["images"] == new_urls
        assert updated["image_url"] == new_urls[0]

    def test_put_reorder_updates_image_url(self, user_session):
        urls = ["https://example.com/r1.jpg", "https://example.com/r2.jpg", "https://example.com/r3.jpg"]
        d = _create_deal(user_session, images=urls)
        assert d["image_url"] == urls[0]
        reordered = [urls[2], urls[0], urls[1]]
        r = user_session.put(f"{API}/deals/{d['id']}", json={
            "title": d["title"], "description": d["description"], "category": "Other", "tags": [],
            "images": reordered,
        })
        assert r.status_code == 200
        body = r.json()
        assert body["images"] == reordered
        assert body["image_url"] == reordered[0]
        # Verify persisted
        r2 = requests.get(f"{API}/deals/{d['id']}")
        assert r2.json()["image_url"] == reordered[0]

    def test_put_can_remove_images(self, user_session):
        urls = [f"https://example.com/rm{i}.jpg" for i in range(4)]
        d = _create_deal(user_session, images=urls)
        kept = urls[:2]
        r = user_session.put(f"{API}/deals/{d['id']}", json={
            "title": d["title"], "description": d["description"], "category": "Other", "tags": [],
            "images": kept,
        })
        assert r.status_code == 200
        assert r.json()["images"] == kept

    def test_put_empty_images_clears(self, user_session):
        d = _create_deal(user_session, images=["https://example.com/x.jpg"])
        r = user_session.put(f"{API}/deals/{d['id']}", json={
            "title": d["title"], "description": d["description"], "category": "Other", "tags": [],
            "images": [],
        })
        assert r.status_code == 200
        body = r.json()
        assert body["images"] == []
        assert body["image_url"] is None


# ---------- Regression: existing flows ----------
class TestRegression:
    def test_list_default(self):
        r = requests.get(f"{API}/deals")
        assert r.status_code == 200
        body = r.json()
        assert "items" in body
        for d in body["items"]:
            assert "images" in d
            assert isinstance(d["images"], list)

    def test_my_deals_includes_images(self, user_session):
        urls = ["https://example.com/mine1.jpg", "https://example.com/mine2.jpg"]
        d = _create_deal(user_session, images=urls)
        r = user_session.get(f"{API}/deals/mine")
        assert r.status_code == 200
        mine = r.json()
        found = next((x for x in mine if x["id"] == d["id"]), None)
        assert found is not None
        assert found["images"] == urls

    def test_admin_login_still_works(self):
        s = _session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
