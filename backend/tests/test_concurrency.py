"""Concurrency: 20 buyers, 1 unit in stock — exactly one checkout wins.

Uses a real uvicorn server + per-thread httpx clients (a shared
``TestClient`` is not thread-safe), mirroring production load.
"""
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import httpx
import uvicorn

from conftest import approved_seller, auth, login, make_product, register


def _free_port() -> int:
    import socket
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_concurrent_checkout_cannot_oversell(tmp_path):
    """20 buyers, 1 unit in stock: exactly one checkout succeeds."""
    db_path = tmp_path / "race.db"
    from app.main import create_app
    app = create_app(database_url=f"sqlite:///{db_path}")
    port = _free_port()
    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="error")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"
    try:
        deadline = time.time() + 15
        while time.time() < deadline:
            try:
                if httpx.get(f"{base}/api/health", timeout=2).status_code == 200:
                    break
            except httpx.HTTPError:
                time.sleep(0.2)
        else:
            raise AssertionError("server did not start")

        setup = httpx.Client(base_url=base, timeout=120)
        seller = approved_seller(setup, "race@test.dev")
        product = make_product(setup, seller["token"], stock=1)
        variant_id = product["variants"][0]["id"]

        def attempt(i):
            with httpx.Client(base_url=base, timeout=120) as c:
                register(c, f"race{i}@test.dev")
                token = login(c, f"race{i}@test.dev")
                r = c.post("/api/orders",
                           json={"items": [{"variant_id": variant_id, "quantity": 1}],
                                 "address": {"name": "R", "line1": "1 St",
                                             "city": "Pune", "postal_code": "411001"}},
                           headers=auth(token))
                return r.status_code

        with ThreadPoolExecutor(max_workers=20) as pool:
            results = list(pool.map(attempt, range(20)))
        assert results.count(201) == 1, results
        assert all(code in (201, 409) for code in results), results
        remaining = setup.get(f"/api/catalog/products/{product['id']}").json()
        assert remaining["variants"][0]["stock"] == 0
    finally:
        server.should_exit = True
        thread.join(timeout=10)
