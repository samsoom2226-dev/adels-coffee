import type { DB, Product } from "../types";

/** Seed data for Adel's coffee: 5 coffee items, 2 sample shops, demo history. */
export function seed(): DB {
  const now = Date.now();
  const iso = (offsetMin = 0) => new Date(now + offsetMin * 60000).toISOString();

  const mk = (
    id: string,
    nameAr: string,
    nameEn: string,
    price: number,
    category: string,
    sortOrder: number
  ): Product => ({
    id,
    nameAr,
    nameEn,
    price,
    category,
    loyaltyThreshold: 10,
    isAvailable: true,
    isArchived: false,
    sortOrder,
    createdAt: iso(),
    updatedAt: iso(),
  });

  const products: Product[] = [
    mk("p_arabic", "قهوة عربية", "Arabic Coffee", 0.5, "قهوة تقليدية", 1),
    mk("p_turkish", "قهوة تركية", "Turkish Coffee", 0.75, "قهوة تقليدية", 2),
    mk("p_espresso", "إسبريسو", "Espresso", 1, "إسبريسو", 3),
    mk("p_cappuccino", "كابتشينو", "Cappuccino", 1.5, "إسبريسو", 4),
    mk("p_spanish", "سبانيش لاتيه مثلج", "Iced Spanish Latte", 2, "قهوة باردة", 5),
  ];

  return {
    products,
    shops: [
      {
        id: "s_pharmacy",
        phone: "0501111111",
        name: "صيدلية النور",
        locationNote: "الباب الجانبي — مدخل الموظفين بجانب موقف السيارات",
        lat: 31.9539,
        lng: 35.9106,
        pinHash: null,
        approved: true,
        createdAt: iso(-60 * 24 * 30),
        updatedAt: iso(-60 * 24 * 30),
      },
      {
        id: "s_mobiles",
        phone: "0502222222",
        name: "الأمانة للجوالات",
        locationNote: "مقابل البنك، الدور الأرضي — اسأل عن أبو خالد",
        lat: null,
        lng: null,
        pinHash: null,
        approved: false,
        createdAt: iso(-10),
        updatedAt: iso(-10),
      },
    ],
    sessions: [],
    orders: [
      {
        id: "o_seed_1",
        number: 1001,
        shopId: "s_pharmacy",
        shopName: "صيدلية النور",
        shopPhone: "0501111111",
        locationNote: "الباب الجانبي — مدخل الموظفين بجانب موقف السيارات",
        lat: 31.9539,
        lng: 35.9106,
        type: "instant",
        status: "delivered",
        scheduledFor: null,
        recurringId: null,
        lines: [
          { productId: "p_arabic", nameAr: "قهوة عربية", nameEn: "Arabic Coffee", unitPrice: 0.5, qty: 2, freeQty: 0, loyaltyThreshold: 10 },
          { productId: "p_spanish", nameAr: "سبانيش لاتيه مثلج", nameEn: "Iced Spanish Latte", unitPrice: 2, qty: 1, freeQty: 0, loyaltyThreshold: 10 },
        ],
        subtotal: 3,
        discount: 0,
        total: 3,
        note: "بدون سكر للعربية",
        warnings: [],
        loyaltyAccrued: true,
        statusHistory: [
          { status: "new", at: iso(-60 * 24) },
          { status: "delivered", at: iso(-60 * 24 + 15) },
        ],
        createdAt: iso(-60 * 24),
        updatedAt: iso(-60 * 24 + 15),
      },
      {
        id: "o_seed_2",
        number: 1002,
        shopId: "s_mobiles",
        shopName: "الأمانة للجوالات",
        shopPhone: "0502222222",
        locationNote: "مقابل البنك، الدور الأرضي — اسأل عن أبو خالد",
        lat: null,
        lng: null,
        type: "instant",
        status: "pending_approval",
        scheduledFor: null,
        recurringId: null,
        lines: [
          { productId: "p_turkish", nameAr: "قهوة تركية", nameEn: "Turkish Coffee", unitPrice: 0.75, qty: 1, freeQty: 0, loyaltyThreshold: 10 },
          { productId: "p_cappuccino", nameAr: "كابتشينو", nameEn: "Cappuccino", unitPrice: 1.5, qty: 2, freeQty: 0, loyaltyThreshold: 10 },
        ],
        subtotal: 3.75,
        discount: 0,
        total: 3.75,
        note: null,
        warnings: [],
        loyaltyAccrued: false,
        statusHistory: [{ status: "pending_approval", at: iso(-3) }],
        createdAt: iso(-3),
        updatedAt: iso(-3),
      },
    ],
    recurring: [
      {
        id: "r_seed_1",
        shopId: "s_pharmacy",
        lines: [
          { productId: "p_arabic", qty: 3, nameAr: "قهوة عربية" },
          { productId: "p_cappuccino", qty: 1, nameAr: "كابتشينو" },
        ],
        timeOfDay: "08:30",
        days: [0, 1, 2, 3, 4],
        paused: false,
        skipDates: [],
        lastGeneratedDate: null,
        lastSkipReason: null,
        note: "طلب الصباح للموظفين",
        createdAt: iso(-60 * 24 * 7),
        updatedAt: iso(-60 * 24 * 7),
      },
    ],
    loyalty: [
      { shopId: "s_pharmacy", productId: "p_arabic", cups: 7, freeAvailable: 0, freeRedeemed: 0, totalEarned: 0 },
      { shopId: "s_pharmacy", productId: "p_spanish", cups: 4, freeAvailable: 1, freeRedeemed: 0, totalEarned: 1 },
    ],
    counters: { order: 1002 },
  };
}
