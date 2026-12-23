"""ORM models for the multi-vendor marketplace.

All money is integer cents. ``Suborder`` is the seller fulfilment unit;
``Order`` is the buyer-facing parent. Inventory lives on ``Variant.stock``
and is guarded by a conditional UPDATE (see services/checkout.py) so the
last unit can never be sold twice.
"""
import enum

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Role(str, enum.Enum):
    buyer = "buyer"
    seller = "seller"
    admin = "admin"
    support = "support"


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    name: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(Enum(Role), default=Role.buyer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class SellerProfile(Base):
    __tablename__ = "seller_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    store_name: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(String(2000), default="")
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending/approved/rejected/suspended
    shipping_flat_cents: Mapped[int] = mapped_column(Integer, default=500)
    free_shipping_threshold_cents: Mapped[int] = mapped_column(Integer, default=5000)
    user: Mapped["User"] = relationship(back_populates="seller_profile")


User.seller_profile = relationship("SellerProfile", back_populates="user", uselist=False)


class Category(Base):
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True)


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("seller_profiles.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(String(4000), default="")
    category: Mapped[str] = mapped_column(String(100), default="General", index=True)
    status: Mapped[str] = mapped_column(String(20), default="draft")  # draft/active/unpublished
    variants: Mapped[list["Variant"]] = relationship(
        back_populates="product", cascade="all, delete-orphan", order_by="Variant.id"
    )


class Variant(Base):
    __tablename__ = "variants"
    __table_args__ = (UniqueConstraint("sku", name="uq_variant_sku"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    sku: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    size: Mapped[str] = mapped_column(String(50), default="")
    color: Mapped[str] = mapped_column(String(50), default="")
    price_cents: Mapped[int] = mapped_column(Integer)
    discount_percent: Mapped[int] = mapped_column(Integer, default=0)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    product: Mapped["Product"] = relationship(back_populates="variants")


class Coupon(Base):
    __tablename__ = "coupons"
    code: Mapped[str] = mapped_column(String(50), primary_key=True)
    percent: Mapped[int] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Settings(Base):
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(String(500))


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="pending_payment")
    # pending_payment / paid / partially_refunded / cancelled
    idempotency_key: Mapped[str] = mapped_column(String(200), default="", index=True)
    coupon: Mapped[str] = mapped_column(String(50), default="")
    shipping_address: Mapped[dict] = mapped_column(JSON, default=dict)
    total_cents: Mapped[int] = mapped_column(Integer, default=0)
    suborders: Mapped[list["Suborder"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", order_by="Suborder.id"
    )


class Suborder(Base):
    __tablename__ = "suborders"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("seller_profiles.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="pending_payment")
    # pending_payment / confirmed / preparing / shipped / delivered / cancelled / refunded
    subtotal_cents: Mapped[int] = mapped_column(Integer, default=0)
    discount_cents: Mapped[int] = mapped_column(Integer, default=0)
    shipping_cents: Mapped[int] = mapped_column(Integer, default=0)
    total_cents: Mapped[int] = mapped_column(Integer, default=0)
    commission_percent: Mapped[int] = mapped_column(Integer, default=5)
    commission_cents: Mapped[int] = mapped_column(Integer, default=0)
    refunded_cents: Mapped[int] = mapped_column(Integer, default=0)
    settled: Mapped[bool] = mapped_column(Boolean, default=False)
    items: Mapped[list["SuborderItem"]] = relationship(
        back_populates="suborder", cascade="all, delete-orphan", order_by="SuborderItem.id"
    )
    order: Mapped["Order"] = relationship(back_populates="suborders")


class SuborderItem(Base):
    __tablename__ = "suborder_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    suborder_id: Mapped[int] = mapped_column(ForeignKey("suborders.id"), index=True)
    variant_id: Mapped[int] = mapped_column(ForeignKey("variants.id"))
    title: Mapped[str] = mapped_column(String(255))
    sku: Mapped[str] = mapped_column(String(100))
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price_cents: Mapped[int] = mapped_column(Integer)
    suborder: Mapped["Suborder"] = relationship(back_populates="items")


class Return(Base):
    __tablename__ = "returns"
    id: Mapped[int] = mapped_column(primary_key=True)
    suborder_id: Mapped[int] = mapped_column(ForeignKey("suborders.id"), index=True)
    reason: Mapped[str] = mapped_column(String(500))
    evidence: Mapped[str] = mapped_column(String(2000), default="")
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending/approved/rejected
    refund_cents: Mapped[int] = mapped_column(Integer, default=0)
    decided_by: Mapped[int] = mapped_column(Integer, default=0)


class WebhookEvent(Base):
    __tablename__ = "webhook_events"
    id: Mapped[str] = mapped_column(String(200), primary_key=True)
    type: Mapped[str] = mapped_column(String(50))
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    amount_cents: Mapped[int] = mapped_column(Integer)
    processed: Mapped[bool] = mapped_column(Boolean, default=True)


class SettlementBatch(Base):
    __tablename__ = "settlement_batches"
    id: Mapped[int] = mapped_column(primary_key=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("seller_profiles.id"), index=True)
    amount_cents: Mapped[int] = mapped_column(Integer)
    suborder_ids: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[DateTime] = mapped_column(DateTime, default=None)
