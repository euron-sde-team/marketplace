"""Pure domain rules: money, commission, state machines, shipping."""
from dataclasses import dataclass
from datetime import datetime, timezone


def effective_unit_price_cents(price_cents: int, discount_percent: int = 0) -> int:
    if not 0 <= discount_percent <= 100:
        raise ValueError("discount_percent must be between 0 and 100")
    return price_cents * (100 - discount_percent) // 100


def commission_for(subtotal_cents: int, percent: int) -> int:
    if not 0 <= percent <= 100:
        raise ValueError("commission percent must be between 0 and 100")
    return subtotal_cents * percent // 100


def shipping_for(subtotal_cents: int, flat_cents: int, free_threshold_cents: int) -> int:
    if free_threshold_cents > 0 and subtotal_cents >= free_threshold_cents:
        return 0
    return flat_cents


def allocate_discount(total_discount: int, weights: list[int]) -> list[int]:
    """Split ``total_discount`` proportionally to ``weights``; remainder goes
    to the largest weight so the parts always sum to the total."""
    total = sum(weights)
    if total <= 0 or total_discount <= 0:
        return [0] * len(weights)
    parts = [total_discount * w // total for w in weights]
    remainder = total_discount - sum(parts)
    for i in sorted(range(len(weights)), key=lambda i: -weights[i])[:remainder]:
        parts[i] += 1
    return parts


@dataclass(frozen=True)
class Transition:
    from_status: str
    to_status: str


# Seller fulfilment lifecycle (suborder). ``pending_payment -> confirmed``
# is done by the payment webhook; the seller endpoint only advances the
# chain from ``confirmed`` onward, so confirming twice is a 409.
FULFILMENT_TRANSITIONS = {
    ("confirmed", "preparing"),
    ("preparing", "shipped"),
    ("shipped", "delivered"),
}


def can_transition(current: str, target: str) -> bool:
    return (current, target) in FULFILMENT_TRANSITIONS


# Order-level states reachable from pending_payment / paid.
ORDER_TRANSITIONS = {
    ("pending_payment", "paid"),
    ("pending_payment", "cancelled"),
    ("paid", "partially_refunded"),
    ("paid", "cancelled"),
    ("partially_refunded", "cancelled"),
}


def order_can_transition(current: str, target: str) -> bool:
    return (current, target) in ORDER_TRANSITIONS


def recompute_payable(subtotal_cents: int, refunded_cents: int,
                      commission_percent_value: int) -> tuple[int, int]:
    """Return (commission_cents, payable_cents) on net-of-refund subtotal."""
    net = max(0, subtotal_cents - refunded_cents)
    commission = commission_for(net, commission_percent_value)
    return commission, net - commission
