"""Deterministic seed data: admin, demo sellers/products, coupons."""
import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import hash_password, set_setting
from .models import Coupon, Product, SellerProfile, Settings, User, Variant


def seed(session: Session) -> None:
    if session.scalar(select(User).where(User.email == "admin@demo.test")):
        return
    admin = User(email="admin@demo.test", password_hash=hash_password("admin1234"),
                 name="Platform Admin", role="admin")
    session.add(admin)
    session.flush()

    set_setting(session, "commission_percent", "5")
    set_setting(session, "webhook_secret", "test-secret")

    for code, percent in (("SAVE10", 10), ("WELCOME20", 20)):
        session.add(Coupon(code=code, percent=percent, active=True))

    demo_sellers = [
        ("seller1@demo.test", "Northwind Goods", 500, 5000),
        ("seller2@demo.test", "Pixel & Paper", 500, 5000),
    ]
    catalog = [
        ("seller1@demo.test", "Trail Running Shoes", "Gadgets", "Trail ready shoes", [
            {"sku": "SHOE-M-42", "size": "42", "color": "grey",
             "price_cents": 8999, "discount_percent": 0, "stock": 12},
            {"sku": "SHOE-M-44", "size": "44", "color": "grey",
             "price_cents": 8999, "discount_percent": 10, "stock": 8},
        ]),
        ("seller1@demo.test", "Steel Water Bottle", "Home", "1L insulated bottle", [
            {"sku": "BOT-1L", "size": "-", "color": "black",
             "price_cents": 2499, "discount_percent": 0, "stock": 40},
        ]),
        ("seller2@demo.test", "Wireless Headphones", "Electronics",
         "Noise-cancelling over-ear", [
            {"sku": "HP-X1-BLK", "size": "-", "color": "black",
             "price_cents": 12999, "discount_percent": 0, "stock": 15},
            {"sku": "HP-X1-WHT", "size": "-", "color": "white",
             "price_cents": 12999, "discount_percent": 0, "stock": 9},
        ]),
        ("seller2@demo.test", "Notebook A5 Pack (3)", "Stationery",
         "Dot-grid A5 notebooks", [
            {"sku": "NB-A5-3", "size": "-", "color": "-",
             "price_cents": 1499, "discount_percent": 0, "stock": 60},
        ]),
    ]

    seller_ids: dict[str, int] = {}
    for email, store_name, flat, threshold in demo_sellers:
        user = User(email=email, password_hash=hash_password("password123"),
                    name=store_name, role="seller")
        session.add(user)
        session.flush()
        profile = SellerProfile(user_id=user.id, store_name=store_name,
                                description=f"{store_name} — demo store",
                                status="approved", shipping_flat_cents=flat,
                                free_shipping_threshold_cents=threshold)
        session.add(profile)
        session.flush()
        seller_ids[email] = profile.id

    for seller_email, title, category, description, variants in catalog:
        product = Product(seller_id=seller_ids[seller_email], title=title,
                          description=description, category=category, status="active")
        session.add(product)
        session.flush()
        for v in variants:
            session.add(Variant(product_id=product.id, **v))
    session.commit()
