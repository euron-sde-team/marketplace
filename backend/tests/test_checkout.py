from conftest import approved_seller, auth, login, make_product, register


def _checkout(client, token, items, address=None, coupon=None, idempotency_key=None):
    headers = auth(token)
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    body = {
        "items": items,
        "address": address or {"name": "Buyer", "line1": "1 Main St",
                               "city": "Pune", "postal_code": "411001"},
    }
    if coupon:
        body["coupon"] = coupon
    return client.post("/api/orders", json=body, headers=headers)


def test_multi_seller_checkout_creates_parent_and_suborders(client):
    alice = approved_seller(client, "alice@test.dev", store_name="Alice")
    bob = approved_seller(client, "bob@test.dev", store_name="Bob")
    p1 = make_product(client, alice["token"], title="A Widget", sku="A-1",
                      price_cents=1000, stock=5)
    p2 = make_product(client, bob["token"], title="B Widget", sku="B-1",
                      price_cents=2000, stock=5)
    register(client, "buyer@test.dev")
    token = login(client, "buyer@test.dev")
    r = _checkout(client, token, [
        {"variant_id": p1["variants"][0]["id"], "quantity": 2},
        {"variant_id": p2["variants"][0]["id"], "quantity": 1},
    ])
    assert r.status_code == 201, r.text
    order = r.json()
    assert order["status"] == "pending_payment"
    assert len(order["suborders"]) == 2
    # Alice: 2 * 1000 + 500 shipping = 2500 ; Bob: 2000 + 500 = 2500
    assert sorted(s["total_cents"] for s in order["suborders"]) == [2500, 2500]
    assert order["total_cents"] == 5000
    # stock decremented
    detail = client.get(f"/api/catalog/products/{p1['id']}").json()
    assert detail["variants"][0]["stock"] == 3


def test_checkout_rejects_more_than_stock(client):
    seller = approved_seller(client, "stock@test.dev")
    p = make_product(client, seller["token"], stock=1)
    register(client, "buyer2@test.dev")
    token = login(client, "buyer2@test.dev")
    r = _checkout(client, token, [{"variant_id": p["variants"][0]["id"],
                                   "quantity": 2}])
    assert r.status_code == 409


def test_checkout_uses_variant_price_and_discount(client):
    seller = approved_seller(client, "disc@test.dev")
    p = make_product(client, seller["token"], price_cents=1000,
                     variants=[{"sku": "D-1", "price_cents": 1000, "stock": 5,
                                "discount_percent": 10}])
    register(client, "discbuyer@test.dev")
    token = login(client, "discbuyer@test.dev")
    r = _checkout(client, token, [{"variant_id": p["variants"][0]["id"],
                                   "quantity": 1}])
    assert r.status_code == 201
    sub = r.json()["suborders"][0]
    # 10% off 1000 = 900 subtotal + 500 shipping
    assert sub["subtotal_cents"] == 900
    assert sub["total_cents"] == 1400


def test_coupon_validation(client):
    seller = approved_seller(client, "cpn@test.dev")
    p = make_product(client, seller["token"], price_cents=2000, stock=5)
    register(client, "cpnbuyer@test.dev")
    token = login(client, "cpnbuyer@test.dev")
    # unknown coupon -> 422
    r = _checkout(client, token, [{"variant_id": p["variants"][0]["id"],
                                   "quantity": 1}], coupon="NOPE")
    assert r.status_code == 422
    # seed coupon SAVE10 gives 10% off subtotals, discount allocated per suborder
    r = _checkout(client, token, [{"variant_id": p["variants"][0]["id"],
                                   "quantity": 1}], coupon="SAVE10")
    assert r.status_code == 201
    sub = r.json()["suborders"][0]
    assert sub["subtotal_cents"] == 1800  # 2000 - 10%
    assert sub["discount_cents"] == 200


def test_empty_cart_checkout_rejected(client):
    register(client, "empty@test.dev")
    token = login(client, "empty@test.dev")
    r = _checkout(client, token, [])
    assert r.status_code == 422


def test_free_shipping_threshold(client):
    seller = approved_seller(client, "free@test.dev", free_shipping_threshold_cents=2000)
    p = make_product(client, seller["token"], price_cents=2500, stock=3)
    register(client, "freebuyer@test.dev")
    token = login(client, "freebuyer@test.dev")
    r = _checkout(client, token, [{"variant_id": p["variants"][0]["id"],
                                   "quantity": 1}])
    assert r.status_code == 201
    assert r.json()["suborders"][0]["shipping_cents"] == 0


def test_idempotent_checkout_replay(client):
    seller = approved_seller(client, "idem@test.dev")
    p = make_product(client, seller["token"], price_cents=1000, stock=5)
    register(client, "idembuyer@test.dev")
    token = login(client, "idembuyer@test.dev")
    body = [{"variant_id": p["variants"][0]["id"], "quantity": 1}]
    r1 = _checkout(client, token, body, idempotency_key="key-1")
    assert r1.status_code == 201
    r2 = _checkout(client, token, body, idempotency_key="key-1")
    assert r2.status_code == 200, r2.text
    assert r2.json()["id"] == r1.json()["id"]
    # stock only decremented once
    detail = client.get(f"/api/catalog/products/{p['id']}").json()
    assert detail["variants"][0]["stock"] == 4


def test_buyer_cannot_see_other_buyers_orders(client):
    seller = approved_seller(client, "vis@test.dev")
    p = make_product(client, seller["token"], stock=5)
    register(client, "vis1@test.dev")
    register(client, "vis2@test.dev")
    t1, t2 = login(client, "vis1@test.dev"), login(client, "vis2@test.dev")
    r = _checkout(client, t1, [{"variant_id": p["variants"][0]["id"], "quantity": 1}])
    assert r.status_code == 201
    oid = r.json()["id"]
    assert client.get(f"/api/orders/{oid}", headers=auth(t2)).status_code == 404
    r = client.get("/api/orders", headers=auth(t2))
    assert all(o["id"] != oid for o in r.json())


def test_seller_order_view_is_scoped(client):
    alice = approved_seller(client, "sa@test.dev")
    bob = approved_seller(client, "sb@test.dev")
    pa = make_product(client, alice["token"], sku="SA-1", stock=5)
    pb = make_product(client, bob["token"], sku="SB-1", stock=5)
    register(client, "scbuyer@test.dev")
    token = login(client, "scbuyer@test.dev")
    r = _checkout(client, token, [
        {"variant_id": pa["variants"][0]["id"], "quantity": 1},
        {"variant_id": pb["variants"][0]["id"], "quantity": 1},
    ])
    assert r.status_code == 201
    order = r.json()
    # seller view: only own suborder
    r = client.get(f"/api/orders/{order['id']}", headers=auth(alice["token"]))
    assert r.status_code == 200
    assert len(r.json()["suborders"]) == 1
    assert r.json()["suborders"][0]["seller_id"] == alice["profile"]["id"]
