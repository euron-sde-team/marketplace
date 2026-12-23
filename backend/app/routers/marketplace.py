"""Auth, seller onboarding, catalog and orders routers."""
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import (
    SESSIONS,
    commission_percent,
    get_setting,
    hash_password,
    new_token,
    set_setting,
    verify_password,
)
from ..models import (
    Coupon,
    Order,
    Product,
    Return,
    SellerProfile,
    Settings,
    Suborder,
    SuborderItem,
    User,
    Variant,
    WebhookEvent,
)
from .deps import db, current_user, require_role, require_seller

auth_router = APIRouter(prefix="/api/auth", tags=["auth"])
seller_router = APIRouter(prefix="/api/sellers", tags=["sellers"])
catalog_router = APIRouter(prefix="/api/catalog", tags=["catalog"])
product_router = APIRouter(prefix="/api/products", tags=["products"])
order_router = APIRouter(prefix="/api/orders", tags=["orders"])
webhook_router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])
seller_ops_router = APIRouter(prefix="/api/seller", tags=["seller"])
admin_router = APIRouter(prefix="/api/admin", tags=["admin"])


def _public_user(user: User) -> dict:
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role.value}


# ---------- auth ----------

class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=200)
    name: str = Field(min_length=1, max_length=255)
    role: str = "buyer"


class LoginIn(BaseModel):
    email: str
    password: str


@auth_router.post("/register", status_code=201)
def register(body: RegisterIn, session: Session = Depends(db)):
    if body.role not in ("buyer", "seller", "support"):
        raise HTTPException(422, "role must be buyer, seller or support")
    if session.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(409, "email already registered")
    user = User(email=body.email, password_hash=hash_password(body.password),
                name=body.name, role=body.role)
    session.add(user)
    session.commit()
    session.refresh(user)
    return _public_user(user)


@auth_router.post("/login")
def login(body: LoginIn, session: Session = Depends(db)):
    user = session.scalar(select(User).where(User.email == body.email))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "invalid credentials")
    token = new_token()
    SESSIONS[token] = user.id
    return {"token": token, "user": _public_user(user)}


@auth_router.get("/me")
def me(user: Annotated[User, Depends(current_user)]):
    return _public_user(user)


# ---------- seller onboarding ----------

class SellerApplyIn(BaseModel):
    store_name: str = Field(min_length=1, max_length=255)
    description: str = Field(default="", max_length=2000)
    shipping_flat_cents: int = Field(default=500, ge=0)
    free_shipping_threshold_cents: int = Field(default=5000, ge=0)


@seller_router.post("/apply", status_code=201)
def apply_seller(body: SellerApplyIn,
                 user: Annotated[User, Depends(require_role("seller"))],
                 session: Session = Depends(db)):
    if session.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id)):
        raise HTTPException(409, "seller profile already exists")
    profile = SellerProfile(user_id=user.id, store_name=body.store_name,
                            description=body.description,
                            shipping_flat_cents=body.shipping_flat_cents,
                            free_shipping_threshold_cents=body.free_shipping_threshold_cents)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return {"id": profile.id, "user_id": profile.user_id,
            "store_name": profile.store_name, "status": profile.status}


@seller_router.get("/me")
def my_profile(user: Annotated[User, Depends(current_user)],
               session: Session = Depends(db)):
    profile = session.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    if not profile:
        raise HTTPException(404, "no seller profile")
    return {"id": profile.id, "user_id": profile.user_id,
            "store_name": profile.store_name, "description": profile.description,
            "status": profile.status,
            "shipping_flat_cents": profile.shipping_flat_cents,
            "free_shipping_threshold_cents": profile.free_shipping_threshold_cents}


# ---------- catalog (public) ----------

def _variant_out(v: Variant) -> dict:
    return {"id": v.id, "sku": v.sku, "size": v.size, "color": v.color,
            "price_cents": v.price_cents, "discount_percent": v.discount_percent,
            "stock": v.stock}


def _product_out(p: Product, include_stock: bool = True) -> dict:
    return {"id": p.id, "seller_id": p.seller_id, "title": p.title,
            "description": p.description, "category": p.category, "status": p.status,
            "variants": [_variant_out(v) for v in p.variants]}


@catalog_router.get("/products")
def list_products(session: Session = Depends(db),
                  q: Optional[str] = Query(default=None),
                  category: Optional[str] = Query(default=None),
                  sort: str = Query(default="newest"),
                  limit: int = Query(default=50, ge=1, le=200)):
    stmt = select(Product).where(Product.status == "active")
    if q:
        stmt = stmt.where(Product.title.ilike(f"%{q}%"))
    if category:
        stmt = stmt.where(Product.category == category)
    stmt = stmt.order_by(Product.id.desc())
    products = list(session.execute(stmt).scalars().all())
    if sort == "price_asc":
        products.sort(key=lambda p: min((v.price_cents for v in p.variants), default=0))
    elif sort == "price_desc":
        products.sort(key=lambda p: min((v.price_cents for v in p.variants), default=0),
                      reverse=True)
    return [_product_out(p) for p in products[:limit]]


@catalog_router.get("/products/{product_id}")
def get_product(product_id: int, session: Session = Depends(db)):
    p = session.get(Product, product_id)
    if not p or p.status != "active":
        raise HTTPException(404, "product not found")
    return _product_out(p)


@catalog_router.get("/sellers/{seller_id}/storefront")
def storefront(seller_id: int, session: Session = Depends(db)):
    profile = session.get(SellerProfile, seller_id)
    if not profile or profile.status != "approved":
        raise HTTPException(404, "store not found")
    products = session.execute(
        select(Product).where(Product.seller_id == seller_id,
                              Product.status == "active")).scalars().all()
    return {"seller": {"id": profile.id, "store_name": profile.store_name,
                       "description": profile.description},
            "products": [_product_out(p) for p in products]}


@catalog_router.get("/categories")
def categories(session: Session = Depends(db)):
    rows = session.execute(select(Product.category).where(Product.status == "active")
                           .distinct()).scalars().all()
    return [{"name": name} for name in sorted(rows)]


# ---------- products (seller-owned) ----------

class VariantIn(BaseModel):
    sku: str = Field(min_length=1, max_length=100)
    size: str = Field(default="", max_length=50)
    color: str = Field(default="", max_length=50)
    price_cents: int = Field(ge=1)
    discount_percent: int = Field(default=0, ge=0, le=100)
    stock: int = Field(default=0, ge=0)


class ProductIn(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str = Field(default="", max_length=4000)
    category: str = Field(default="General", max_length=100)
    status: str = Field(default="draft")
    variants: list[VariantIn] = Field(min_length=1)


@product_router.post("", status_code=201)
def create_product(body: ProductIn,
                   seller: Annotated[SellerProfile, Depends(require_seller)],
                   session: Session = Depends(db)):
    if body.status not in ("draft", "active", "unpublished"):
        raise HTTPException(422, "invalid product status")
    skus = [v.sku for v in body.variants]
    if len(set(skus)) != len(skus):
        raise HTTPException(422, "duplicate SKU in variants")
    for v in body.variants:
        if session.scalar(select(Variant).where(Variant.sku == v.sku)):
            raise HTTPException(409, f"SKU {v.sku} already exists")
    product = Product(seller_id=seller.id, title=body.title,
                      description=body.description, category=body.category,
                      status=body.status)
    session.add(product)
    session.flush()
    for v in body.variants:
        session.add(Variant(product_id=product.id, sku=v.sku, size=v.size,
                            color=v.color, price_cents=v.price_cents,
                            discount_percent=v.discount_percent, stock=v.stock))
    session.commit()
    session.refresh(product)
    return _product_out(product)


@product_router.get("/mine")
def my_products(seller: Annotated[SellerProfile, Depends(require_seller)],
                session: Session = Depends(db)):
    rows = session.execute(
        select(Product).where(Product.seller_id == seller.id).order_by(Product.id.desc())
    ).scalars().all()
    return [_product_out(p) for p in rows]


@product_router.patch("/{product_id}")
def update_product(product_id: int, body: dict,
                   seller: Annotated[SellerProfile, Depends(require_seller)],
                   session: Session = Depends(db)):
    p = session.get(Product, product_id)
    if not p or p.seller_id != seller.id:
        raise HTTPException(404, "product not found")
    if "title" in body:
        p.title = body["title"]
    if "description" in body:
        p.description = body["description"]
    if "status" in body:
        if body["status"] not in ("draft", "active", "unpublished"):
            raise HTTPException(422, "invalid product status")
        p.status = body["status"]
    if "variants" in body:
        for var in body["variants"]:
            v = session.get(Variant, var.get("id"))
            if not v or v.product_id != p.id:
                raise HTTPException(404, "variant not found")
            for field in ("price_cents", "discount_percent", "stock", "size", "color"):
                if field in var:
                    setattr(v, field, var[field])
    session.commit()
    session.refresh(p)
    return _product_out(p)


@product_router.delete("/{product_id}")
def delete_product(product_id: int,
                   seller: Annotated[SellerProfile, Depends(require_seller)],
                   session: Session = Depends(db)):
    p = session.get(Product, product_id)
    if not p or p.seller_id != seller.id:
        raise HTTPException(404, "product not found")
    session.delete(p)
    session.commit()
    return {"deleted": product_id}


# ---------- orders (checkout, view, cancel, returns) ----------

class OrderItemIn(BaseModel):
    variant_id: int
    quantity: int = Field(ge=1)


class CheckoutIn(BaseModel):
    items: list[OrderItemIn] = Field(min_length=1)
    address: dict = Field(min_length=1)
    coupon: str = Field(default="")


def _order_out(order: Order, for_seller_id: Optional[int] = None) -> dict:
    subs = order.suborders
    if for_seller_id is not None:
        subs = [s for s in subs if s.seller_id == for_seller_id]
    return {
        "id": order.id, "buyer_id": order.buyer_id, "status": order.status,
        "coupon": order.coupon, "total_cents": order.total_cents,
        "shipping_address": order.shipping_address,
        "suborders": [
            {"id": s.id, "seller_id": s.seller_id, "status": s.status,
             "subtotal_cents": s.subtotal_cents, "discount_cents": s.discount_cents,
             "shipping_cents": s.shipping_cents, "total_cents": s.total_cents,
             "commission_cents": s.commission_cents, "refunded_cents": s.refunded_cents,
             "items": [{"id": i.id, "variant_id": i.variant_id, "title": i.title,
                        "sku": i.sku, "quantity": i.quantity,
                        "unit_price_cents": i.unit_price_cents} for i in s.items]}
            for s in subs
        ],
    }


@order_router.post("", status_code=201)
def checkout(response: Response, body: CheckoutIn,
             user: Annotated[User, Depends(require_role("buyer"))],
             session: Session = Depends(db),
             idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key")):
    if idempotency_key:
        existing = session.scalar(select(Order).where(
            Order.buyer_id == user.id, Order.idempotency_key == idempotency_key))
        if existing:
            response.status_code = 200
            return _order_out(existing)
    from ..services.checkout import checkout_service
    return checkout_service(session, user, body, idempotency_key or "")


@order_router.get("")
def list_orders(user: Annotated[User, Depends(current_user)],
                session: Session = Depends(db)):
    if user.role.value == "admin":
        rows = session.execute(select(Order).order_by(Order.id.desc())).scalars().all()
        return [_order_out(o) for o in rows]
    if user.role.value == "support":
        rows = session.execute(select(Order).order_by(Order.id.desc())).scalars().all()
        return [_order_out(o) for o in rows]
    if user.role.value == "seller":
        profile = session.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
        if not profile:
            return []
        rows = session.execute(
            select(Order).join(Suborder).where(Suborder.seller_id == profile.id)
            .order_by(Order.id.desc()).distinct()).scalars().all()
        return [_order_out(o, for_seller_id=profile.id) for o in rows]
    rows = session.execute(select(Order).where(Order.buyer_id == user.id)
                           .order_by(Order.id.desc())).scalars().all()
    return [_order_out(o) for o in rows]


@order_router.get("/{order_id}")
def get_order(order_id: int, user: Annotated[User, Depends(current_user)],
              session: Session = Depends(db)):
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(404, "order not found")
    if user.role.value == "buyer" and order.buyer_id != user.id:
        raise HTTPException(404, "order not found")
    if user.role.value == "seller":
        profile = session.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
        if not profile or all(s.seller_id != profile.id for s in order.suborders):
            raise HTTPException(404, "order not found")
        return _order_out(order, for_seller_id=profile.id)
    return _order_out(order)


@order_router.post("/{order_id}/cancel")
def cancel_order(order_id: int, user: Annotated[User, Depends(current_user)],
                 session: Session = Depends(db)):
    order = session.get(Order, order_id)
    if not order or order.buyer_id != user.id:
        raise HTTPException(404, "order not found")
    if order.status != "pending_payment":
        raise HTTPException(409, "only pending_payment orders can be cancelled by the buyer")
    _cancel_suborders(session, order.suborders)
    order.status = "cancelled"
    session.commit()
    session.refresh(order)
    return _order_out(order)


@order_router.post("/{order_id}/suborders/{suborder_id}/cancel")
def cancel_suborder(order_id: int, suborder_id: int,
                    user: Annotated[User, Depends(current_user)],
                    session: Session = Depends(db)):
    order = session.get(Order, order_id)
    sub = session.get(Suborder, suborder_id)
    if not order or not sub or sub.order_id != order.id:
        raise HTTPException(404, "suborder not found")
    is_buyer = user.role.value == "buyer" and order.buyer_id == user.id
    is_seller_owner = False
    if user.role.value == "seller":
        profile = session.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
        is_seller_owner = bool(profile and profile.id == sub.seller_id)
    if not (is_buyer or is_seller_owner or user.role.value == "admin"):
        raise HTTPException(404, "suborder not found")
    if sub.status not in ("pending_payment", "confirmed", "preparing"):
        raise HTTPException(409, f"suborder in state {sub.status} cannot be cancelled")
    _cancel_suborder(session, sub)
    if all(s.status in ("cancelled", "refunded") for s in order.suborders):
        order.status = "cancelled"
    session.commit()
    session.refresh(order)
    return _order_out(order, for_seller_id=sub.seller_id if user.role.value == "seller" else None)


def _cancel_suborder(session: Session, sub: Suborder) -> None:
    if sub.status == "cancelled":
        return
    # Restock only if payment was taken; pending_payment stock was already
    # reserved by decrementing, so restoring here keeps counts consistent.
    for item in sub.items:
        variant = session.get(Variant, item.variant_id)
        if variant:
            variant.stock += item.quantity
    sub.status = "cancelled"


def _cancel_suborders(session: Session, suborders: list[Suborder]) -> None:
    for sub in suborders:
        _cancel_suborder(session, sub)


class ReturnIn(BaseModel):
    reason: str = Field(min_length=1, max_length=500)
    evidence: str = Field(default="", max_length=2000)


@order_router.post("/{order_id}/suborders/{suborder_id}/return", status_code=201)
def create_return(order_id: int, suborder_id: int, body: ReturnIn,
                  user: Annotated[User, Depends(require_role("buyer"))],
                  session: Session = Depends(db)):
    order = session.get(Order, order_id)
    sub = session.get(Suborder, suborder_id)
    if not order or not sub or sub.order_id != order.id or order.buyer_id != user.id:
        raise HTTPException(404, "suborder not found")
    if sub.status != "delivered":
        raise HTTPException(409, "returns are only possible for delivered suborders")
    ret = Return(suborder_id=sub.id, reason=body.reason, evidence=body.evidence)
    session.add(ret)
    session.commit()
    session.refresh(ret)
    return {"id": ret.id, "suborder_id": ret.suborder_id, "status": ret.status}


# ---------- webhooks (simulated payment provider) ----------

class WebhookIn(BaseModel):
    id: str
    type: str
    order_id: int
    amount_cents: int
    provider: str = "simulated"


@webhook_router.post("/payments")
def payment_webhook(body: WebhookIn, session: Session = Depends(db),
                    secret: str = Header(default="", alias="X-Webhook-Secret")):
    expected = get_setting(session, "webhook_secret", "test-secret")
    if secret != expected:
        raise HTTPException(401, "invalid webhook secret")
    existing = session.get(WebhookEvent, body.id)
    if existing:
        order = session.get(Order, existing.order_id)
        return {"id": existing.id, "status": order.status, "duplicate": True}
    order = session.get(Order, body.order_id)
    if not order:
        raise HTTPException(404, "order not found")
    if body.type == "payment.captured":
        if order.status != "pending_payment":
            raise HTTPException(409, f"order in state {order.status} cannot be captured")
        if body.amount_cents != order.total_cents:
            raise HTTPException(422, "amount does not match order total")
        order.status = "paid"
        for sub in order.suborders:
            sub.status = "confirmed"
    elif body.type == "payment.failed":
        if order.status != "pending_payment":
            raise HTTPException(409, f"order in state {order.status} cannot fail")
        _cancel_suborders(session, order.suborders)
        order.status = "cancelled"
    else:
        raise HTTPException(422, f"unknown event type {body.type}")
    session.add(WebhookEvent(id=body.id, type=body.type, order_id=order.id,
                             amount_cents=body.amount_cents))
    session.commit()
    session.refresh(order)
    return {"id": body.id, "status": order.status, "duplicate": False}


# ---------- seller operations ----------

@seller_ops_router.post("/suborders/{suborder_id}/transition")
def transition_suborder(suborder_id: int, body: dict,
                        seller: Annotated[SellerProfile, Depends(require_seller)],
                        session: Session = Depends(db)):
    from ..domain.pricing import can_transition
    sub = session.get(Suborder, suborder_id)
    if not sub or sub.seller_id != seller.id:
        raise HTTPException(404, "suborder not found")
    target = body.get("status")
    if target == sub.status:
        # Re-asserting the current state is an idempotent no-op (the webhook
        # already moved pending_payment -> confirmed).
        return {"id": sub.id, "status": sub.status}
    if not can_transition(sub.status, target):
        raise HTTPException(409, f"cannot transition from {sub.status} to {target}")
    sub.status = target
    session.commit()
    return {"id": sub.id, "status": sub.status}


class ReturnDecisionIn(BaseModel):
    decision: str
    refund_cents: int = Field(default=0, ge=0)


@seller_ops_router.post("/returns/{return_id}/decide")
def decide_return(return_id: int, body: ReturnDecisionIn,
                  seller: Annotated[SellerProfile, Depends(require_seller)],
                  session: Session = Depends(db)):
    from ..domain.pricing import recompute_payable
    ret = session.get(Return, return_id)
    if not ret:
        raise HTTPException(404, "return not found")
    sub = session.get(Suborder, ret.suborder_id)
    if not sub or sub.seller_id != seller.id:
        raise HTTPException(404, "return not found")
    if ret.status != "pending":
        raise HTTPException(409, "return already decided")
    if body.decision not in ("approve", "reject"):
        raise HTTPException(422, "decision must be approve or reject")
    if body.decision == "approve":
        if body.refund_cents > sub.subtotal_cents:
            raise HTTPException(422, "refund exceeds suborder subtotal")
        sub.refunded_cents += body.refund_cents
        commission, payable = recompute_payable(sub.subtotal_cents, sub.refunded_cents,
                                                sub.commission_percent)
        sub.commission_cents = commission
        if sub.refunded_cents >= sub.subtotal_cents:
            sub.status = "refunded"
        session.add(WebhookEvent(id=f"refund-{ret.id}-{sub.refunded_cents}",
                                 type="payment.refunded", order_id=sub.order_id,
                                 amount_cents=body.refund_cents))
        if sub.refunded_cents >= sub.subtotal_cents:
            order = session.get(Order, sub.order_id)
            if all(s.status in ("refunded", "cancelled") for s in order.suborders):
                order.status = "cancelled"
    ret.status = "approved" if body.decision == "approve" else "rejected"
    ret.refund_cents = body.refund_cents
    ret.decided_by = seller.user_id
    session.commit()
    session.refresh(ret)
    return {"id": ret.id, "status": ret.status, "refund_cents": ret.refund_cents}


@seller_ops_router.get("/reports")
def seller_reports(seller: Annotated[SellerProfile, Depends(require_seller)],
                   session: Session = Depends(db)):
    subs = session.execute(select(Suborder).where(Suborder.seller_id == seller.id)
                           .order_by(Suborder.id)).scalars().all()
    gross = sum(s.subtotal_cents for s in subs)
    refunded = sum(s.refunded_cents for s in subs)
    commission = sum(s.commission_cents for s in subs)
    payable = sum(max(0, s.subtotal_cents - s.refunded_cents) - s.commission_cents
                  for s in subs if not s.settled)
    settled = sum(max(0, s.subtotal_cents - s.refunded_cents) - s.commission_cents
                  for s in subs if s.settled)
    return {"gross_subtotal_cents": gross, "refunded_cents": refunded,
            "commission_cents": commission, "payable_cents": payable,
            "settled_cents": settled}


# ---------- admin ----------

@admin_router.get("/sellers")
def list_sellers(user: Annotated[User, Depends(require_role("admin", "support"))],
                 session: Session = Depends(db)):
    return [{"id": p.id, "store_name": p.store_name, "status": p.status}
            for p in session.execute(select(SellerProfile)).scalars().all()]


def _moderate_seller(profile_id: int, target: str,
                     user: Annotated[User, Depends(require_role("admin"))],
                     session: Session = Depends(db)):
    profile = session.get(SellerProfile, profile_id)
    if not profile:
        raise HTTPException(404, "seller not found")
    profile.status = target
    session.commit()
    return {"id": profile.id, "status": profile.status}


@admin_router.post("/sellers/{profile_id}/approve")
def approve_seller(profile_id: int, user: Annotated[User, Depends(require_role("admin"))],
                   session: Session = Depends(db)):
    return _moderate_seller(profile_id, "approved", user, session)


@admin_router.post("/sellers/{profile_id}/reject")
def reject_seller(profile_id: int, user: Annotated[User, Depends(require_role("admin"))],
                  session: Session = Depends(db)):
    return _moderate_seller(profile_id, "rejected", user, session)


@admin_router.post("/products/{product_id}/moderate")
def moderate_product(product_id: int, body: dict,
                     user: Annotated[User, Depends(require_role("admin"))],
                     session: Session = Depends(db)):
    p = session.get(Product, product_id)
    if not p:
        raise HTTPException(404, "product not found")
    action = body.get("action")
    if action == "unpublish":
        p.status = "unpublished"
    elif action == "publish":
        p.status = "active"
    else:
        raise HTTPException(422, "action must be publish or unpublish")
    session.commit()
    return {"id": p.id, "status": p.status}


@admin_router.put("/commission")
def set_commission(body: dict, user: Annotated[User, Depends(require_role("admin"))],
                   session: Session = Depends(db)):
    percent = body.get("percent")
    if not isinstance(percent, int) or not 0 <= percent <= 100:
        raise HTTPException(422, "percent must be an integer between 0 and 100")
    set_setting(session, "commission_percent", str(percent))
    session.commit()
    return {"commission_percent": percent}


@admin_router.post("/settlements/run")
def run_settlements(user: Annotated[User, Depends(require_role("admin"))],
                    session: Session = Depends(db)):
    from datetime import datetime, timezone

    from ..models import SettlementBatch
    # Settle every seller's paid (confirmed+) unsettled suborders in one run;
    # returns a batch per seller, plus a zero-amount batch when nothing is
    # pending so a repeat run is a safe no-op.
    pending = session.execute(
        select(Suborder).where(Suborder.settled.is_(False),
                               Suborder.status.not_in(("pending_payment", "cancelled", "refunded")))
        .order_by(Suborder.id)
    ).scalars().all()
    by_seller: dict[int, list[Suborder]] = {}
    for s in pending:
        by_seller.setdefault(s.seller_id, []).append(s)
    if not by_seller:
        return {"seller_id": 0, "amount_cents": 0, "suborder_ids": []}
    batches = []
    for target_id, subs in by_seller.items():
        amount = sum(max(0, s.subtotal_cents - s.refunded_cents) - s.commission_cents
                     for s in subs)
        for s in subs:
            s.settled = True
        batch = SettlementBatch(seller_id=target_id, amount_cents=amount,
                                suborder_ids=[s.id for s in subs],
                                created_at=datetime.now(timezone.utc))
        session.add(batch)
        batches.append({"seller_id": target_id, "amount_cents": amount,
                        "suborder_ids": [s.id for s in subs]})
    session.commit()
    return batches[0] if len(batches) == 1 else {"batches": batches}


@admin_router.get("/overview")
def overview(user: Annotated[User, Depends(require_role("admin"))],
             session: Session = Depends(db)):
    counts = {
        "users": session.scalar(select(func.count()).select_from(User)),
        "sellers": session.scalar(select(func.count()).select_from(SellerProfile)),
        "products": session.scalar(select(func.count()).select_from(Product)),
        "orders": session.scalar(select(func.count()).select_from(Order)),
    }
    return counts
