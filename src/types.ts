export interface User {
  id: number;
  email: string;
  name: string;
  role: "buyer" | "seller" | "admin" | "support";
}

export interface Variant {
  id: number;
  sku: string;
  size: string;
  color: string;
  price_cents: number;
  discount_percent: number;
  stock: number;
}

export interface Product {
  id: number;
  seller_id: number;
  title: string;
  description: string;
  category: string;
  status: string;
  variants: Variant[];
}

export interface CartLine {
  variant_id: number;
  title: string;
  sku: string;
  unit_price_cents: number;
  quantity: number;
}

export interface Suborder {
  id: number;
  seller_id: number;
  status: string;
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  total_cents: number;
  commission_cents: number;
  refunded_cents: number;
  items: {
    id: number;
    variant_id: number;
    title: string;
    sku: string;
    quantity: number;
    unit_price_cents: number;
  }[];
}

export interface Order {
  id: number;
  buyer_id: number;
  status: string;
  coupon: string;
  total_cents: number;
  shipping_address: Record<string, string>;
  suborders: Suborder[];
}

export const money = (cents: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })
    .format(cents / 100);

export const priceOf = (v: Variant) =>
  Math.round((v.price_cents * (100 - v.discount_percent)) / 100);
