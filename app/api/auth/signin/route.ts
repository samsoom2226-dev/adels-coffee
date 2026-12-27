import { hashPin, NEW_SHOP_POLICY, normalizePhone, publicShop, validatePin } from "@/lib/server/auth";
import { mutate } from "@/lib/server/db";
import { ApiError, cleanText, handle, optionalCoord, readBody, uid } from "@/lib/server/http";
import type { Shop } from "@/lib/types";

/**
 * Fast phone sign-in (no OTP). New phone -> registers shop. Existing phone ->
 * signs in (PIN required only if the shop set one).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const b = await readBody(req);
    const phone = normalizePhone(b.phone);
    const pin = validatePin(b.pin);

    return mutate((db) => {
      let shop = db.shops.find((s) => s.phone === phone);
      let created = false;
      if (shop) {
        if (shop.pinHash && (!pin || hashPin(phone, pin) !== shop.pinHash)) {
          throw new ApiError(401, "الرمز السري غير صحيح");
        }
      } else {
        const name = cleanText(b.shopName, 60);
        const locationNote = cleanText(b.locationNote, 200);
        if (!name) throw new ApiError(400, "اسم المحل مطلوب");
        if (!locationNote || locationNote.length < 4) throw new ApiError(400, "وصف موقع التوصيل مطلوب (مثال: بجانب الصيدلية، مدخل الموظفين)");
        const now = new Date().toISOString();
        const newShop: Shop = {
          id: uid("s_"),
          phone,
          name,
          locationNote,
          lat: optionalCoord(b.lat, -90, 90),
          lng: optionalCoord(b.lng, -180, 180),
          pinHash: pin ? hashPin(phone, pin) : null,
          approved: NEW_SHOP_POLICY === "instant",
          createdAt: now,
          updatedAt: now,
        };
        db.shops.push(newShop);
        shop = newShop;
        created = true;
      }
      const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
      db.sessions.push({ token, shopId: shop.id, createdAt: new Date().toISOString() });
      return { token, shop: publicShop(shop), created };
    });
  });
}
