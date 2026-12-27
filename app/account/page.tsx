"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LocationPicker } from "@/components/LocationPicker";
import { useSession } from "@/components/providers/SessionProvider";
import { Alert, ProgressBar } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useLoyalty, useMenu } from "@/lib/client/hooks";
import type { PublicShop } from "@/lib/types";

function Account() {
  const { session, updateShop, leave, signOut, recent, signIn } = useSession();
  const shop = session!.shop;
  const [name, setName] = useState(shop.name);
  const [loc, setLoc] = useState(shop.locationNote);
  const [coords, setCoords] = useState(shop.lat != null && shop.lng != null ? { lat: shop.lat, lng: shop.lng } : null);
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const loyalty = useLoyalty(session?.token);
  const menu = useMenu();

  async function save(extra: object = {}) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ shop: PublicShop }>("/api/me", {
        method: "PATCH",
        token: session!.token,
        body: { name, locationNote: loc, lat: coords?.lat ?? null, lng: coords?.lng ?? null, ...(pin ? { pin } : {}), ...extra },
      });
      updateShop(r.shop);
      setPin("");
      setMsg({ kind: "success", text: "تم الحفظ ✅" });
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const others = recent.filter((r) => r.shop.id !== shop.id);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold text-brand-900">حساب المحل</h1>

      <section className="card space-y-4">
        <div className="text-sm text-stone-500" dir="ltr">{shop.phone}</div>
        <div>
          <label className="label" htmlFor="n">اسم المحل</label>
          <input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="l">وصف موقع التوصيل</label>
          <textarea id="l" className="input min-h-24 py-3" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="مثال: بجانب الصيدلية، مدخل الموظفين" />
        </div>
        <LocationPicker value={coords} onChange={setCoords} />
        <div>
          <label className="label" htmlFor="p">{shop.hasPin ? "تغيير الرمز السري" : "إضافة رمز سري (اختياري)"}</label>
          <input id="p" className="input text-center tracking-[0.4em]" dir="ltr" inputMode="numeric" maxLength={4} placeholder="----" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
          {shop.hasPin && (
            <button className="mt-2 text-sm font-bold text-red-700 underline" onClick={() => save({ removePin: true })}>إزالة الرمز السري</button>
          )}
        </div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <button className="btn-primary w-full" disabled={busy || !name.trim() || loc.trim().length < 4 || (pin.length > 0 && pin.length !== 4)} onClick={() => save()}>
          حفظ
        </button>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-extrabold">⭐ بطاقة الولاء</h2>
        <p className="text-sm text-stone-600">كل صنف له عداده الخاص — تُحتسب الأكواب بعد التسليم فقط.</p>
        {(menu.data ?? []).map((p) => {
          const r = loyalty.data?.find((x) => x.productId === p.id);
          const th = p.loyaltyThreshold;
          return (
            <div key={p.id}>
              <div className="mb-1 flex justify-between text-sm font-bold">
                <span>{p.nameAr}</span>
                <span>
                  {Math.min(r?.cups ?? 0, th)}/{th}
                  {r?.freeAvailable ? ` · 🎁 ${r.freeAvailable}` : ""}
                </span>
              </div>
              <ProgressBar value={r?.cups ?? 0} max={th} />
            </div>
          );
        })}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-extrabold">تبديل المحل / الخروج</h2>
        {others.map((r) => (
          <button key={r.shop.id} className="btn-ghost w-full justify-between" onClick={() => signIn(r)}>
            <span>🏪 {r.shop.name}</span>
            <span>تبديل ←</span>
          </button>
        ))}
        <button className="btn-outline w-full" onClick={leave}>تسجيل محل آخر</button>
        <button
          className="btn-danger w-full"
          onClick={() => confirm("تسجيل الخروج وإزالة هذا المحل من الجوال؟") && signOut()}
        >
          تسجيل الخروج
        </button>
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <AppShell>
      <Account />
    </AppShell>
  );
}
