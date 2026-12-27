import { requireAdmin } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { materializeRecurring, recurringView } from "@/lib/server/recurring";

/** Upcoming daily recurring orders, soonest first. */
export async function GET(req: Request) {
  return handle(() => {
    requireAdmin(req);
    return mutate((db) => {
      materializeRecurring(db);
      const views = db.recurring.map((r) => recurringView(db, r));
      views.sort((a, b) => {
        if (!a.next) return 1;
        if (!b.next) return -1;
        return a.next.dueAt.localeCompare(b.next.dueAt);
      });
      return { recurring: views };
    });
  });
}
