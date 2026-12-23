"""Checkout service: atomic stock reservation, seller split, pricing.

Stock is decremented with a conditional UPDATE
(``UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?``)
inside a single transaction. If any line fails, the whole checkout rolls
back — the last unit can never be oversold, even under concurrent load.
"""
from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session

from ..database import commission_percent
from ..domain.pricing import allocate_discount, effective_unit_price_cents, shipping_for
from ..models import Coupon, Order, SellerProfile, Suborder, SuborderItem, User, Variant


def checkout_service(session: Session, buyer: User, body, idempotency_key: str) -> dict:
    from ..routers.marketplace import _order_out

    # Validate coupon before touching stock.
    coupon_percent = 0
    if body.coupon:
        coupon = session.get(Coupon, body.coupon.upper())
        if not coupon or not coupon.active:
            raise HTTPException(422, f"unknown or inactive coupon {body.coupon}")
        coupon_percent = coupon.percent

    # Merge duplicate variant lines.
    merged: dict[int, int] = {}
    for item in body.items:
        merged[item.variant_id] = merged.get(item.variant_id, 0) + item.quantity

    # Reserve stock atomically, line by line.
    reserved: list[tuple[Variant, int]] = []
    for variant_id, quantity in merged.items():
        variant = session.get(Variant, variant_id)
        if not variant or variant.product.status != "active":
            raise HTTPException(404, f"variant {variant_id} not available")
        result = session.execute(
            update(Variant)
            .where(Variant.id == variant_id, Variant.stock >= quantity)
            .values(stock=Variant.stock - quantity)
        )
        if result.rowcount != 1:
            session.rollback()
            raise HTTPException(409, f"insufficient stock for variant {variant_id}")
        session.refresh(variant)
        reserved.append((variant, quantity))

    try:
        order = Order(buyer_id=buyer.id, idempotency_key=idempotency_key,
                      coupon=body.coupon.upper() if body.coupon else "",
                      shipping_address=body.address)
        session.add(order)
        session.flush()

        # Group by seller, preserving first-seen order.
        by_seller: dict[int, list[tuple[Variant, int]]] = {}
        for variant, quantity in reserved:
            by_seller.setdefault(variant.product.seller_id, []).append((variant, quantity))

        pct = commission_percent(session)
        lines = []
        for seller_id, seller_lines in by_seller.items():
            subtotal = sum(
                effective_unit_price_cents(v.price_cents, v.discount_percent) * q
                for v, q in seller_lines
            )
            lines.append((seller_id, seller_lines, subtotal))

        # Coupon discount is allocated across suborders by subtotal weight.
        discounts = (
            allocate_discount(
                sum(l[2] for l in lines) * coupon_percent // 100,
                [l[2] for l in lines],
            )
            if coupon_percent
            else [0] * len(lines)
        )

        total = 0
        for (seller_id, seller_lines, gross), discount in zip(lines, discounts):
            profile = session.get(SellerProfile, seller_id)
            subtotal = gross - discount
            shipping = shipping_for(subtotal, profile.shipping_flat_cents,
                                    profile.free_shipping_threshold_cents)
            commission = subtotal * pct // 100
            sub = Suborder(order_id=order.id, seller_id=seller_id,
                           subtotal_cents=subtotal, discount_cents=discount,
                           shipping_cents=shipping,
                           total_cents=subtotal + shipping,
                           commission_percent=pct, commission_cents=commission)
            session.add(sub)
            session.flush()
            for variant, quantity in seller_lines:
                session.add(SuborderItem(
                    suborder_id=sub.id, variant_id=variant.id,
                    title=variant.product.title, sku=variant.sku,
                    quantity=quantity,
                    unit_price_cents=effective_unit_price_cents(
                        variant.price_cents, variant.discount_percent)))
            total += sub.total_cents
        order.total_cents = total
        session.commit()
        session.refresh(order)
        return _order_out(order)
    except HTTPException:
        session.rollback()
        raise
    except Exception:
        session.rollback()
        raise
