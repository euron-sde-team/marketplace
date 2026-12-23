import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.main import create_app  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    db_path = tmp_path / "test.db"
    app = create_app(database_url=f"sqlite:///{db_path}")
    with TestClient(app) as c:
        yield c


def register(client, email, password="secret123", name="Test User", role="buyer"):
    r = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "name": name, "role": role},
    )
    assert r.status_code == 201, r.text
    return r.json()


def login(client, email, password="secret123"):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def approved_seller(client, email, store_name="Demo Store", **store_kwargs):
    """Register a seller, apply for a store and approve it as admin."""
    user = register(client, email, role="seller")
    token = login(client, email)
    payload = {
        "store_name": store_name,
        "description": "Demo store",
        "shipping_flat_cents": 500,
        "free_shipping_threshold_cents": 5000,
    }
    payload.update(store_kwargs)
    r = client.post("/api/sellers/apply", json=payload, headers=auth(token))
    assert r.status_code == 201, r.text
    profile = r.json()
    admin_token = login(client, "admin@demo.test", "admin1234")
    r = client.post(
        f"/api/admin/sellers/{profile['id']}/approve", headers=auth(admin_token)
    )
    assert r.status_code == 200, r.text
    return {"user": user, "token": token, "profile": profile}


def make_product(client, seller_token, title="Widget", price_cents=1000, stock=10,
                 category="Gadgets", sku="WID-1", status="active", variants=None):
    if variants is None:
        variants = [{"sku": sku, "size": "M", "color": "black",
                     "price_cents": price_cents, "stock": stock}]
    r = client.post(
        "/api/products",
        json={"title": title, "description": "A widget",
              "category": category, "status": status, "variants": variants},
        headers=auth(seller_token),
    )
    assert r.status_code == 201, r.text
    return r.json()
