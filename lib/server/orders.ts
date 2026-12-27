import "server-only";
import type { DB, Order, OrderLine, OrderStatus, OrderType, Shop } from "../types";
import { uid } from "./http";

export function createOrderRecord(
  db: DB,
  shop: Shop,
  input: {
    type: OrderType;
    scheduledFor: string | null;
    lines: OrderLine[];
    note?: string | null;
    recurringId?: string | null;
    warnings?: string[];
  }
): Order {
  const now = new Date().toISOString();
  const status: OrderStatus = shop.approved ? "new" : "pending_approval";
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  const subtotal = round3(input.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0));
  const discount = round3(input.lines.reduce((s, l) => s + l.unitPrice * l.freeQty, 0));
  db.counters.order += 1;
  const order: Order = {
    id: uid("o_"),
    number: db.counters.order,
    shopId: shop.id,
    shopName: shop.name,
    shopPhone: shop.phone,
    locationNote: shop.locationNote,
    lat: shop.lat,
    lng: shop.lng,
    type: input.type,
    status,
    scheduledFor: input.scheduledFor,
    recurringId: input.recurringId ?? null,
    lines: input.lines,
    subtotal,
    discount,
    total: round3(Math.max(0, subtotal - discount)),
    note: input.note ?? null,
    warnings: input.warnings ?? [],
    loyaltyAccrued: false,
    statusHistory: [{ status, at: now }],
    createdAt: now,
    updatedAt: now,
  };
  db.orders.push(order);
  return order;
}

export function setStatus(order: Order, status: OrderStatus) {
  const at = new Date().toISOString();
  order.status = status;
  order.updatedAt = at;
  order.statusHistory.push({ status, at });
}

/** Approve a shop and release any of its orders waiting for approval. */
export function approveShop(db: DB, shop: Shop) {
  shop.approved = true;
  shop.updatedAt = new Date().toISOString();
  for (const o of db.orders) {
    if (o.shopId === shop.id && o.status === "pending_approval") setStatus(o, "new");
  }
}

/** Sort key: when the order actually needs to go out. */
export const dueTime = (o: Order) => new Date(o.scheduledFor ?? o.createdAt).getTime();
