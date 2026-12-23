"""Marketplace application factory.

``create_app(database_url=...)`` builds an isolated app (its own engine,
seeded once) — tests use this so no suite ever touches the dev database.
"""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Database
from .routers.marketplace import (
    admin_router,
    auth_router,
    catalog_router,
    order_router,
    product_router,
    seller_ops_router,
    seller_router,
    webhook_router,
)
from .seed import seed

logging.basicConfig(level=logging.INFO, format='{"time": "%(asctime)s", "level": "%(levelname)s", "msg": "%(message)s"}')
logger = logging.getLogger("marketplace")


def create_app(database_url: str | None = None) -> FastAPI:
    url = database_url or os.environ.get(
        "MARKETPLACE_DATABASE_URL", "sqlite:///./data/marketplace.db")
    db = Database(url)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        with db.session() as session:
            seed(session)
        logger.info("marketplace ready on %s", url)
        yield

    app = FastAPI(title="Marketplace API", version="1.0.0", lifespan=lifespan)
    app.state.db = db

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router)
    app.include_router(seller_router)
    app.include_router(catalog_router)
    app.include_router(product_router)
    app.include_router(order_router)
    app.include_router(webhook_router)
    app.include_router(seller_ops_router)
    app.include_router(admin_router)

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    return app


app = create_app()
