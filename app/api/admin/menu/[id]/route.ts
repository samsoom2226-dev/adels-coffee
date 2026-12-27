import { requireAdmin } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { ApiError, handle, readBody } from "@/lib/server/http";
import { validateProduct } from "@/lib/server/validate";

type Ctx = { params: Promise<{ id: string }> };

/** Edit fields, toggle is_available, archive/restore. Existing orders keep their snapshot. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  return handle(async () => {
    requireAdmin(req);
    const v = validateProduct(await readBody(req), true);
    return mutate((db) => {
      const p = db.products.find((x) => x.id === id);
      if (!p) throw new ApiError(404, "الصنف غير موجود");
      Object.assign(p, v, { updatedAt: new Date().toISOString() });
      return { product: p };
    });
  });
}

/**
 * Delete: hard-delete only if nothing references the item; otherwise archive it
 * so order history, loyalty progress and recurring templates stay consistent.
 */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return handle(() => {
    requireAdmin(req);
    return mutate((db) => {
      const p = db.products.find((x) => x.id === id);
      if (!p) throw new ApiError(404, "الصنف غير موجود");
      const referenced =
        db.orders.some((o) => o.lines.some((l) => l.productId === id)) ||
        db.recurring.some((r) => r.lines.some((l) => l.productId === id)) ||
        db.loyalty.some((l) => l.productId === id && (l.cups > 0 || l.freeAvailable > 0));
      if (referenced) {
        p.isArchived = true;
        p.isAvailable = false;
        p.updatedAt = new Date().toISOString();
        return { archived: true, product: p };
      }
      db.products = db.products.filter((x) => x.id !== id);
      return { deleted: true };
    });
  });
}
