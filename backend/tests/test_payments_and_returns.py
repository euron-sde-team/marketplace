import json

from conftest import approved_seller, auth, login, make_product, register


def _buy(client, seller_token, qty, buyer_email, **kwargs):
    p = make_product(client, seller_token, stock=kwargs.pop("stock", 5), **kwargs)
    register(client, buyer_email)
    token = login(client, buyer_email)
    r = client.post("/api/orders",
                    json={"items": [{"variant_id": p["variants"][0]["id"],
                                     "quantity": qty}],
                          "address": {"name": "B", "line1": "1 St",
                                      "city": "Pune", "postal_code": "411001"}},
                    headers=auth(token))
    assert r.status_code == 201, r.text
    return r.json(), token


def _webhook(client, event_id, order_id, event_type="payment.captured", amount=1500):
    payload = {"id": event_id, "type": event_type, "order_id": order_id,
               "amount_cents": amount, "provider": "simulated"}
    return client.post("/api/webhooks/payments",
                       json=payload, headers={"X-Webhook-Secret": "test-secret"})


def test_payment_webhook_marks_paid_and_is_idempotent(client):
    seller = approved_seller(client, "pay@test.dev")
    order, _ = _buy(client, seller["token"], 1, "paybuyer@test.dev")
    assert order["status"] == "pending_payment"
    r = _webhook(client, "evt_1", order["id"], amount=order["total_cents"])
    assert r.status_code == 200 and r.json()["status"] == "paid"
    # duplicate event: ignored, no double processing
    r = _webhook(client, "evt_1", order["id"], amount=order["total_cents"])
    assert r.status_code == 200
    assert r.json()["duplicate"] is True
    assert client.get(f"/api/orders/{order['id']}",
                      headers=auth(login(client, "paybuyer@test.dev"))).json()["status"] == "paid"


def test_webhook_wrong_secret_rejected(client):
    seller = approved_seller(client, "sec@test.dev")
    order, _ = _buy(client, seller["token"], 1, "secbuyer@test.dev")
    r = client.post("/api/webhooks/payments",
                    json={"id": "evt_x", "type": "payment.captured",
                          "order_id": order["id"], "amount_cents": 1},
                    headers={"X-Webhook-Secret": "wrong"})
    assert r.status_code == 401


def test_webhook_amount_mismatch_rejected(client):
    seller = approved_seller(client, "amt@test.dev")
    order, _ = _buy(client, seller["token"], 1, "amtbuyer@test.dev")
    r = _webhook(client, "evt_amt", order["id"], amount=999999)
    assert r.status_code == 422


def test_payment_failed_webhook_releases_stock(client):
    seller = approved_seller(client, "fail@test.dev")
    order, _ = _buy(client, seller["token"], 1, "failbuyer@test.dev", stock=2)
    r = _webhook(client, "evt_fail", order["id"], event_type="payment.failed",
                 amount=order["total_cents"])
    assert r.status_code == 200
    assert r.json()["status"] == "cancelled"
    # stock restored (was 1 after purchase)
    p = client.get("/api/catalog/products?limit=1").json()[0]
    assert p["variants"][0]["stock"] == 2


def test_buyer_cancel_pending_payment_restores_stock(client):
    seller = approved_seller(client, "bc@test.dev")
    order, token = _buy(client, seller["token"], 2, "bcbuyer@test.dev", stock=5)
    r = client.post(f"/api/orders/{order['id']}/cancel", headers=auth(token))
    assert r.status_code == 200 and r.json()["status"] == "cancelled"
    p = client.get(f"/api/catalog/products/{order['suborders'][0]['id']}".replace(
        "suborders", "x"))  # placeholder; real check below
    products = client.get("/api/catalog/products").json()
    assert products[0]["variants"][0]["stock"] == 5


def test_paid_order_cancel_requires_seller_or_admin(client):
    seller = approved_seller(client, "pc@test.dev")
    order, token = _buy(client, seller["token"], 1, "pcbuyer@test.dev")
    _webhook(client, "evt_pc", order["id"], amount=order["total_cents"])
    # buyer cannot cancel a paid order outright
    r = client.post(f"/api/orders/{order['id']}/cancel", headers=auth(token))
    assert r.status_code == 409


def test_buyer_can_cancel_suborder_when_paid_but_not_fulfilled(client):
    seller = approved_seller(client, "sub@test.dev")
    order, token = _buy(client, seller["token"], 1, "subbuyer@test.dev")
    _webhook(client, "evt_sub", order["id"], amount=order["total_cents"])
    sub_id = order["suborders"][0]["id"]
    r = client.post(f"/api/orders/{order['id']}/suborders/{sub_id}/cancel",
                    headers=auth(token))
    assert r.status_code == 200
    assert r.json()["status"] == "cancelled"


def test_seller_fulfilment_state_machine(client):
    seller = approved_seller(client, "fsm@test.dev")
    order, _ = _buy(client, seller["token"], 1, "fsmbuyer@test.dev")
    _webhook(client, "evt_fsm", order["id"], amount=order["total_cents"])
    sub_id = order["suborders"][0]["id"]
    # cannot ship before confirming
    r = client.post(f"/api/seller/suborders/{sub_id}/transition",
                    json={"status": "shipped"}, headers=auth(seller["token"]))
    assert r.status_code == 409
    # confirm -> preparing -> shipped -> delivered is valid
    for nxt in ("confirmed", "preparing", "shipped", "delivered"):
        r = client.post(f"/api/seller/suborders/{sub_id}/transition",
                        json={"status": nxt}, headers=auth(seller["token"]))
        assert r.status_code == 200, (nxt, r.text)
        assert r.json()["status"] == nxt
    # delivered is terminal
    r = client.post(f"/api/seller/suborders/{sub_id}/transition",
                    json={"status": "preparing"}, headers=auth(seller["token"]))
    assert r.status_code == 409


def test_seller_cannot_transition_another_sellers_suborder(client):
    alice = approved_seller(client, "fsm2a@test.dev")
    bob = approved_seller(client, "fsm2b@test.dev")
    order, _ = _buy(client, alice["token"], 1, "fsm2buyer@test.dev")
    _webhook(client, "evt_fsm2", order["id"], amount=order["total_cents"])
    sub_id = order["suborders"][0]["id"]
    r = client.post(f"/api/seller/suborders/{sub_id}/transition",
                    json={"status": "confirmed"}, headers=auth(bob["token"]))
    assert r.status_code == 404


def test_return_flow_and_partial_refund_updates_payable(client):
    seller = approved_seller(client, "ret@test.dev")
    order, token = _buy(client, seller["token"], 1, "retbuyer@test.dev",
                        price_cents=2000, stock=5)
    _webhook(client, "evt_ret", order["id"], amount=order["total_cents"])
    sub_id = order["suborders"][0]["id"]
    # drive to delivered
    for nxt in ("confirmed", "preparing", "shipped", "delivered"):
        client.post(f"/api/seller/suborders/{sub_id}/transition",
                    json={"status": nxt}, headers=auth(seller["token"]))
    r = client.post(f"/api/orders/{order['id']}/suborders/{sub_id}/return",
                    json={"reason": "damaged", "evidence": "photo:broken"},
                    headers=auth(token))
    assert r.status_code == 201, r.text
    return_id = r.json()["id"]
    # seller approves with a partial refund (half of subtotal)
    r = client.post(f"/api/seller/returns/{return_id}/decide",
                    json={"decision": "approve", "refund_cents": 1000},
                    headers=auth(seller["token"]))
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "approved"
    assert r.json()["refund_cents"] == 1000
    # payable drops by the refund; commission recalculates on net
    r = client.get("/api/seller/reports", headers=auth(seller["token"]))
    report = r.json()
    assert report["refunded_cents"] == 1000
    # 2000 subtotal, 5% commission -> 100; after refund of 1000, net 1000 -> 50
    assert report["payable_cents"] == 950
    assert report["commission_cents"] == 50


def test_return_rejected_for_unpaid_order(client):
    seller = approved_seller(client, "run@test.dev")
    order, token = _buy(client, seller["token"], 1, "runbuyer@test.dev")
    sub_id = order["suborders"][0]["id"]
    r = client.post(f"/api/orders/{order['id']}/suborders/{sub_id}/return",
                    json={"reason": "changed mind"}, headers=auth(token))
    assert r.status_code == 409


def test_settlement_batch_pulls_pending_payable(client):
    seller = approved_seller(client, "set@test.dev")
    order, _ = _buy(client, seller["token"], 1, "setbuyer@test.dev",
                    price_cents=2000, stock=5)
    _webhook(client, "evt_set", order["id"], amount=order["total_cents"])
    admin = login(client, "admin@demo.test", "admin1234")
    r = client.post("/api/admin/settlements/run", headers=auth(admin))
    assert r.status_code == 200, r.text
    batch = r.json()
    # 2000 subtotal - 5% commission (100) = 1900 payable
    assert batch["seller_id"] == seller["profile"]["id"]
    assert batch["amount_cents"] == 1900
    # report shows settled, no double-settling on a second run
    r = client.post("/api/admin/settlements/run", headers=auth(admin))
    assert r.status_code == 200
    assert r.json()["amount_cents"] == 0


def test_support_role_read_only(client):
    support = register(client, "support@test.dev", role="support")
    token = login(client, "support@test.dev")
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 200
    # support cannot create products or approve sellers
    assert client.post("/api/products", json={}, headers=auth(token)).status_code in (403, 422)
    assert client.post("/api/admin/settlements/run", headers=auth(token)).status_code == 403


def test_commission_configuration(client):
    admin = login(client, "admin@demo.test", "admin1234")
    r = client.put("/api/admin/commission", json={"percent": 10}, headers=auth(admin))
    assert r.status_code == 200
    assert r.json()["commission_percent"] == 10
    seller = approved_seller(client, "com@test.dev")
    order, _ = _buy(client, seller["token"], 1, "combuyer@test.dev",
                    price_cents=2000, stock=5)
    _webhook(client, "evt_com", order["id"], amount=order["total_cents"])
    r = client.get("/api/seller/reports", headers=auth(seller["token"]))
    assert r.json()["commission_cents"] == 200  # 10% of 2000
    assert r.json()["payable_cents"] == 1800
    # restore default for other tests
    client.put("/api/admin/commission", json={"percent": 5}, headers=auth(admin))
