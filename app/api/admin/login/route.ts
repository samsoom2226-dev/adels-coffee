import { requireAdmin } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";

export async function POST(req: Request) {
  return handle(() => {
    requireAdmin(req);
    return { ok: true };
  });
}
