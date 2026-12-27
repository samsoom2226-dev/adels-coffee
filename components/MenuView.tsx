"use client";

import { fmtMoney } from "@/lib/labels";
import type { LoyaltyRecord, Product } from "@/lib/types";
import { useCart } from "./providers/CartProvider";
import { ProgressBar, Stepper } from "./ui";

export function LoyaltyLine({ product, record }: { product: Product; record?: LoyaltyRecord }) {
  const th = Math.max(1, product.loyaltyThreshold);
  const cups = Math.min(record?.cups ?? 0, th);
  const free = record?.freeAvailable ?? 0;
  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-brand-800">
          ⭐ {cups}/{th} — {th - cups === 0 ? "كوبك المجاني جاهز!" : `باقي ${th - cups} لكوب مجاني`}
        </span>
        {free > 0 && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-white">🎁 {free} مجاني</span>}
      </div>
      <ProgressBar value={cups} max={th} label={`تقدم الولاء لـ ${product.nameAr}`} />
    </div>
  );
}

export function ProductCard({ product, record }: { product: Product; record?: LoyaltyRecord }) {
  const { lines, add, setQty } = useCart();
  const qty = lines.find((l) => l.productId === product.id)?.qty ?? 0;
  const off = !product.isAvailable;

  return (
    <div className={`card ${off ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold text-stone-900">{product.nameAr}</h3>
          {product.nameEn && (
            <p className="text-sm font-medium text-stone-500" dir="ltr">
              {product.nameEn}
            </p>
          )}
          <p className="mt-1 text-lg font-extrabold text-brand-700">{fmtMoney(product.price)}</p>
        </div>
        <div className="shrink-0">
          {off ? (
            <span className="inline-block rounded-xl bg-stone-200 px-3 py-2 font-bold text-stone-700">نفد حالياً</span>
          ) : qty > 0 ? (
            <Stepper value={qty} onChange={(v) => setQty(product.id, v)} label={`كمية ${product.nameAr}`} />
          ) : (
            <button className="btn-primary px-6" onClick={() => add(product.id)}>
              + أضف
            </button>
          )}
        </div>
      </div>
      <LoyaltyLine product={product} record={record} />
    </div>
  );
}

export function MenuView({ products, loyalty }: { products: Product[]; loyalty: LoyaltyRecord[] }) {
  const groups = new Map<string, Product[]>();
  for (const p of products) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  if (!products.length) return <p className="py-10 text-center text-stone-500">القائمة فارغة حالياً</p>;

  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([cat, items]) => (
        <section key={cat}>
          <h2 className="mb-3 text-lg font-extrabold text-brand-800">{cat}</h2>
          <div className="space-y-3">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} record={loyalty.find((r) => r.productId === p.id)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
