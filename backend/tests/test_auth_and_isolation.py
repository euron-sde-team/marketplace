import pytest
from conftest import approved_seller, auth, login, make_product, register


def test_register_and_login(client):
    user = register(client, "buyer1@test.dev", name="Buyer One")
    assert user["email"] == "buyer1@test.dev"
    assert user["role"] == "buyer"
    token = login(client, "buyer1@test.dev")
    r = client.get("/api/auth/me", headers=auth(token))
    assert r.status_code == 200 and r.json()["email"] == "buyer1@test.dev"


def test_duplicate_email_rejected(client):
    register(client, "dup@test.dev")
    r = client.post("/api/auth/register",
                    json={"email": "dup@test.dev", "password": "secret123",
                          "name": "Second", "role": "buyer"})
    assert r.status_code == 409


def test_short_password_rejected(client):
    r = client.post("/api/auth/register",
                    json={"email": "short@test.dev", "password": "123",
                          "name": "X", "role": "buyer"})
    assert r.status_code == 422


def test_wrong_password_401(client):
    register(client, "wrong@test.dev")
    r = client.post("/api/auth/login",
                    json={"email": "wrong@test.dev", "password": "wrongpass"})
    assert r.status_code == 401


def test_missing_token_401(client):
    assert client.get("/api/auth/me").status_code == 401


def test_buyer_cannot_apply_as_seller_store_without_seller_role(client):
    register(client, "plain@test.dev", role="buyer")
    token = login(client, "plain@test.dev")
    r = client.post("/api/sellers/apply",
                    json={"store_name": "Nope", "description": "x"},
                    headers=auth(token))
    assert r.status_code == 403


def test_seller_application_pending_until_approved(client):
    register(client, "pending@test.dev", role="seller")
    token = login(client, "pending@test.dev")
    r = client.post("/api/sellers/apply",
                    json={"store_name": "Pending Store", "description": "soon"},
                    headers=auth(token))
    assert r.status_code == 201
    assert r.json()["status"] == "pending"
    # pending sellers cannot create products
    r = client.post("/api/products",
                    json={"title": "T", "description": "d", "category": "C",
                          "variants": [{"sku": "S1", "price_cents": 100, "stock": 1}]},
                    headers=auth(token))
    assert r.status_code == 403


def test_seller_rejection(client):
    register(client, "rej@test.dev", role="seller")
    token = login(client, "rej@test.dev")
    r = client.post("/api/sellers/apply",
                    json={"store_name": "Reject Me", "description": "no"},
                    headers=auth(token))
    pid = r.json()["id"]
    admin = login(client, "admin@demo.test", "admin1234")
    r = client.post(f"/api/admin/sellers/{pid}/reject", headers=auth(admin))
    assert r.status_code == 200 and r.json()["status"] == "rejected"
    # rejected seller still cannot list products
    r = client.post("/api/products",
                    json={"title": "T", "description": "d", "category": "C",
                          "variants": [{"sku": "S2", "price_cents": 100, "stock": 1}]},
                    headers=auth(token))
    assert r.status_code == 403


def test_seller_isolation(client):
    alice = approved_seller(client, "alice@test.dev", store_name="Alice Shop")
    bob = approved_seller(client, "bob@test.dev", store_name="Bob Shop")
    product = make_product(client, alice["token"], title="Alice Widget",
                           sku="AL-1")
    # Bob cannot see Alice's product in seller listings...
    r = client.get("/api/products/mine", headers=auth(bob["token"]))
    assert r.status_code == 200
    assert all(p["id"] != product["id"] for p in r.json())
    # ...nor edit it
    r = client.patch(f"/api/products/{product['id']}",
                     json={"title": "Hacked"}, headers=auth(bob["token"]))
    assert r.status_code == 404
    r = client.delete(f"/api/products/{product['id']}", headers=auth(bob["token"]))
    assert r.status_code == 404
    # Admin can moderate it
    admin = login(client, "admin@demo.test", "admin1234")
    r = client.post(f"/api/admin/products/{product['id']}/moderate",
                    json={"action": "unpublish"}, headers=auth(admin))
    assert r.status_code == 200 and r.json()["status"] == "unpublished"


def test_non_admin_cannot_approve_seller(client):
    register(client, "notadmin@test.dev", role="seller")
    token = login(client, "notadmin@test.dev")
    r = client.post("/api/sellers/apply",
                    json={"store_name": "S", "description": "d"},
                    headers=auth(token))
    pid = r.json()["id"]
    r = client.post(f"/api/admin/sellers/{pid}/approve", headers=auth(token))
    assert r.status_code == 403


def test_product_validation(client):
    seller = approved_seller(client, "val@test.dev")
    # zero price variant
    r = client.post("/api/products",
                    json={"title": "Bad", "description": "d", "category": "C",
                          "variants": [{"sku": "B1", "price_cents": 0, "stock": 1}]},
                    headers=auth(seller["token"]))
    assert r.status_code == 422
    # duplicate SKU inside one product
    r = client.post("/api/products",
                    json={"title": "Dup", "description": "d", "category": "C",
                          "variants": [{"sku": "D1", "price_cents": 100, "stock": 1},
                                       {"sku": "D1", "price_cents": 100, "stock": 1}]},
                    headers=auth(seller["token"]))
    assert r.status_code == 422


def test_public_catalog_filters_and_hides_drafts(client):
    seller = approved_seller(client, "cat@test.dev")
    make_product(client, seller["token"], title="Public Widget", category="Gadgets")
    make_product(client, seller["token"], title="Draft Widget", category="Gadgets",
                 sku="DR-1", status="draft")
    r = client.get("/api/catalog/products?q=Widget")
    assert r.status_code == 200
    titles = [p["title"] for p in r.json()]
    assert "Public Widget" in titles and "Draft Widget" not in titles
    r = client.get("/api/catalog/products?category=Gadgets&sort=price_asc")
    assert all(p["category"] == "Gadgets" for p in r.json())
