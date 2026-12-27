import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import type { DB, PublicShop, Shop } from "../types";
import { ApiError } from "./http";

export const ADMIN_PIN = process.env.ADMIN_PIN || "1234";
export const NEW_SHOP_POLICY = (process.env.NEW_SHOP_POLICY || "approval") as "approval" | "instant";

/** Accepts Arabic-Indic digits, spaces, dashes, +country code. */
export function normalizePhone(raw: unknown): string {
  if (typeof raw !== "string") throw new ApiError(400, "رقم الجوال مطلوب");
  const latin = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const digits = latin.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) throw new ApiError(400, "رقم الجوال غير صحيح");
  return digits;
}

export function validatePin(pin: unknown): string | null {
  if (pin === undefined || pin === null || pin === "") return null;
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) throw new ApiError(400, "الرمز السري يجب أن يكون 4 أرقام");
  return pin;
}

export const hashPin = (phone: string, pin: string) =>
  createHash("sha256").update(`adels-coffee:${phone}:${pin}`).digest("hex");

export function publicShop(shop: Shop): PublicShop {
  const { pinHash, ...rest } = shop;
  return { ...rest, hasPin: !!pinHash };
}

export function tokenFrom(req: Request) {
  return (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

export function requireShop(req: Request, db: DB): Shop {
  const token = tokenFrom(req);
  const session = token ? db.sessions.find((s) => s.token === token) : undefined;
  const shop = session ? db.shops.find((s) => s.id === session.shopId) : undefined;
  if (!shop) throw new ApiError(401, "يرجى تسجيل الدخول");
  return shop;
}

export function requireAdmin(req: Request) {
  const given = Buffer.from(req.headers.get("x-admin-pin") || "");
  const expected = Buffer.from(ADMIN_PIN);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new ApiError(401, "رمز المالك غير صحيح");
  }
}
