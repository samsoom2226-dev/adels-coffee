"use client";

import { useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api } from "@/lib/client/api";
import { CURRENCY, DEFAULT_LOYALTY_THRESHOLD } from "@/lib/config";
import { fmtMoney } from "@/lib/labels";
import type { Product } from "@/lib/types";

interface Form {
  id?: string;
  nameAr: string;
  nameEn: string;
  price: string;
  category: string;
  loyaltyThreshold: string;
  isAvailable: boolean;
}
const EMPTY: Form = { nameAr: "", nameEn: "", price: "", category: "", loyaltyThreshold: String(DEFAULT_LOYALTY_THRESHOLD), isAvailable: true };

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-9 w-16 shrink-0 rounded-full transition ${on ? "bg-emerald-600" : "bg-stone-300"}`}
    >
      <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${on ? "start-8" : "start-1"}`} />
    </button>
  );
}

export function MenuManager({ pin }: { pin: string }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const list = (await api<{ products: Product[] }>("/api/admin/menu", { adminPin: pin })).products;
      setProducts(list);
      setPriceDrafts({});
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  async function call(path: string, method: string, body?: object, ok?: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ archived?: boolean }>(path, { method, adminPin: pin, body });
      setMsg({ kind: "success", text: r.archived ? "الصنف مرتبط بطلبات سابقة — تمت أرشفته بدلاً من حذفه (يمكن استعادته)" : ok ?? "تم ✅" });
      await load();
      return true;
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const body = {
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      price: Number(form.price),
      category: form.category,
      loyaltyThreshold: Number(form.loyaltyThreshold || DEFAULT_LOYALTY_THRESHOLD),
      isAvailable: form.isAvailable,
    };
    const ok = form.id
      ? await call(`/api/admin/menu/${form.id}`, "PATCH", body, "تم تحديث الصنف — يظهر للعملاء فوراً")
      : await call("/api/admin/menu", "POST", body, "تمت إضافة الصنف ✅");
    if (ok) setForm(null);
  }

  async function saveInlinePrice(p: Product) {
    const raw = priceDrafts[p.id];
    if (raw === undefined) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      setMsg({ kind: "error", text: "السعر غير صحيح" });
      return;
    }
    await call(`/api/admin/menu/${p.id}`, "PATCH", { price: n }, `تم تحديث سعر «${p.nameAr}» إلى ${fmtMoney(n)}`);
  }

  if (!products) return <Spinner />;
  const live = products.filter((p) => !p.isArchived);
  const archived = products.filter((p) => p.isArchived);
  const categories = [...new Set(products.map((p) => p.category))];
  const groups = new Map<string, Product[]>();
  for (const p of live) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);

  return (
    <div className="space-y-4">
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      {form ? (
        <form onSubmit={submit} className="card space-y-3 ring-2 ring-brand-700">
          <h2 className="text-xl font-extrabold">{form.id ? "تعديل صنف" : "إضافة صنف جديد"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">الاسم بالعربي *</label>
              <input className="input" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
            </div>
            <div>
              <label className="label">الاسم بالإنجليزي (اختياري)</label>
              <input className="input" dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
            </div>
            <div>
              <label className="label">السعر ({CURRENCY}) *</label>
              <input className="input" required type="number" min={0} step="0.05" placeholder="1.50" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label className="label">التصنيف *</label>
              <input className="input" required list="cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              <datalist id="cats">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label">أكواب الولاء لكوب مجاني</label>
              <input className="input" type="number" min={1} max={100} value={form.loyaltyThreshold} onChange={(e) => setForm({ ...form, loyaltyThreshold: e.target.value })} />
            </div>
            <div className="flex items-center gap-3 pt-7">
              <Toggle on={form.isAvailable} onChange={() => setForm({ ...form, isAvailable: !form.isAvailable })} label="متوفر" />
              <span className="font-bold">{form.isAvailable ? "متوفر" : "غير متوفر"}</span>
            </div>
          </div>
          {form.id && <p className="text-sm text-stone-500">تعديل السعر أو الاسم لا يغيّر الطلبات السابقة (محفوظة كما طُلبت).</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary" disabled={busy}>{form.id ? "حفظ التعديل" : "إضافة"}</button>
            <button type="button" className="btn-ghost" onClick={() => setForm(null)}>إلغاء</button>
          </div>
        </form>
      ) : (
        <button className="btn-primary w-full min-h-14 text-lg" onClick={() => setForm(EMPTY)}>+ إضافة صنف جديد</button>
      )}

      {[...groups.entries()].map(([cat, items]) => (
        <section key={cat} className="space-y-2">
          <h3 className="text-lg font-extrabold text-brand-800">{cat}</h3>
          {items.map((p) => {
            const draft = priceDrafts[p.id];
            const val = draft !== undefined ? draft : String(p.price);
            const dirty = draft !== undefined && Number(draft) !== p.price;
            return (
              <div key={p.id} className={`card space-y-3 ${p.isAvailable ? "" : "bg-stone-50"}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-extrabold">{p.nameAr}</div>
                    {p.nameEn && <div className="text-sm text-stone-500" dir="ltr">{p.nameEn}</div>}
                    <div className="text-sm font-bold text-brand-700">
                      ⭐ {p.loyaltyThreshold} أكواب = 1 مجاني
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${p.isAvailable ? "text-emerald-700" : "text-stone-500"}`}>{p.isAvailable ? "متوفر" : "نفد"}</span>
                    <Toggle on={p.isAvailable} label={`توفر ${p.nameAr}`} onChange={() => call(`/api/admin/menu/${p.id}`, "PATCH", { isAvailable: !p.isAvailable }, p.isAvailable ? `«${p.nameAr}» نفد الآن` : `«${p.nameAr}» متوفر الآن`)} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3">
                  <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveInlinePrice(p);
                    }}
                  >
                    <label className="sr-only" htmlFor={`price-${p.id}`}>السعر</label>
                    <div className="flex items-center gap-1.5 rounded-2xl border-2 border-brand-200 bg-white px-3 focus-within:border-brand-700">
                      <input
                        id={`price-${p.id}`}
                        type="number"
                        min={0}
                        step="0.05"
                        inputMode="decimal"
                        dir="ltr"
                        className="h-11 w-24 bg-transparent text-lg font-extrabold text-stone-900 focus:outline-none"
                        value={val}
                        onChange={(e) => setPriceDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                      />
                      <span className="text-sm font-bold text-brand-700">{CURRENCY}</span>
                    </div>
                    {dirty && (
                      <button type="submit" className="btn-accent min-h-11 px-4 text-sm" disabled={busy}>
                        حفظ السعر
                      </button>
                    )}
                  </form>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-ghost min-h-11 px-4"
                      onClick={() => {
                        setForm({ id: p.id, nameAr: p.nameAr, nameEn: p.nameEn ?? "", price: String(p.price), category: p.category, loyaltyThreshold: String(p.loyaltyThreshold), isAvailable: p.isAvailable });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      ✏️ تعديل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost min-h-11 px-4 text-red-700"
                      disabled={busy}
                      onClick={() => confirm(`حذف «${p.nameAr}»؟`) && call(`/api/admin/menu/${p.id}`, "DELETE", undefined, "تم حذف الصنف")}
                    >
                      🗑 حذف
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {archived.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-lg font-extrabold text-stone-500">الأرشيف (مخفي عن العملاء)</h3>
          {archived.map((p) => (
            <div key={p.id} className="card flex items-center justify-between gap-2 bg-stone-50 opacity-80">
              <span className="font-bold">{p.nameAr} · {fmtMoney(p.price)}</span>
              <button className="btn-outline min-h-11 px-4" onClick={() => call(`/api/admin/menu/${p.id}`, "PATCH", { isArchived: false, isAvailable: true }, "تمت الاستعادة")}>
                استعادة
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
