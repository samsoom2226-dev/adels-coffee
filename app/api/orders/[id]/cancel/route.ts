import { customerCancelState } from "@/lib/labels";
import { requireShop } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { ApiError, handle } from "@/lib/server/http";
import { refundFree } from "@/lib/server/loyalty";
import { setStatus } from "@/lib/server/orders";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(() =>
    mutate((db) => {
      const shop = requireShop(req, db);
      const order = db.orders.find((o) => o.id === id && o.shopId === shop.id);
      if (!order) throw new ApiError(404, "الطلب غير موجود");
      const state = customerCancelState(order);
      if (!state.ok) throw new ApiError(409, state.reason!);
      setStatus(order, "cancelled");
      refundFree(db, order);
      return { order };
    })
  );
}
