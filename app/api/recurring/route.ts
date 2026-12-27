import { requireShop } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { materializeRecurring, recurringView } from "@/lib/server/recurring";

export async function GET(req: Request) {
  return handle(() =>
    mutate((db) => {
      const shop = requireShop(req, db);
      materializeRecurring(db);
      return {
        recurring: db.recurring.filter((r) => r.shopId === shop.id).map((r) => recurringView(db, r)),
      };
    })
  );
}
