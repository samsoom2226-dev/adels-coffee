import { requireAdmin } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { dueTime } from "@/lib/server/orders";
import { materializeRecurring } from "@/lib/server/recurring";
import { ORDER_STATUSES, ORDER_TYPES, type OrderStatus, type OrderType } from "@/lib/types";

const ACTIVE: OrderStatus[] = ["pending_approval", "new", "preparing", "out_for_delivery"];

/** Owner queue (polled every few seconds). ?type=instant|scheduled|recurring&status=active|all|<status> */
export async function GET(req: Request) {
  return handle(() => {
    requireAdmin(req);
    const url = new URL(req.url);
    const type = url.searchParams.get("type") as OrderType | null;
    const status = url.searchParams.get("status") || "active";

    return mutate((db) => {
      materializeRecurring(db);
      const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
      for (const o of db.orders) counts[o.status]++;

      let list = db.orders;
      if (type && ORDER_TYPES.includes(type)) list = list.filter((o) => o.type === type);
      if (status === "active") list = list.filter((o) => ACTIVE.includes(o.status));
      else if (ORDER_STATUSES.includes(status as OrderStatus)) list = list.filter((o) => o.status === status);

      const isActive = status === "active" || ACTIVE.includes(status as OrderStatus);
      list = [...list].sort((a, b) =>
        isActive ? dueTime(a) - dueTime(b) : b.updatedAt.localeCompare(a.updatedAt)
      );
      return {
        orders: list.slice(0, 200),
        counts,
        pendingShops: db.shops.filter((s) => !s.approved).length,
        serverTime: new Date().toISOString(),
      };
    });
  });
}
