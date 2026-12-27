import { requireShop } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";
import { handle } from "@/lib/server/http";

export async function GET(req: Request) {
  return handle(() => {
    const db = readDb();
    const shop = requireShop(req, db);
    return { loyalty: db.loyalty.filter((r) => r.shopId === shop.id) };
  });
}
