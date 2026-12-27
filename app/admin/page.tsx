"use client";

import { useEffect, useState } from "react";
import { MenuManager } from "@/components/admin/MenuManager";
import { OrdersQueue } from "@/components/admin/OrdersQueue";
import { RecurringUpcoming } from "@/components/admin/RecurringUpcoming";
import { ShopsPanel } from "@/components/admin/ShopsPanel";
import { Brand } from "@/components/Brand";
import { Alert, Spinner } from "@/components/ui";
import { api } from "@/lib/client/api";

const KEY = "adels:adminPin";
type Tab = "orders" | "menu" | "recurring" | "shops";
const TABS: { id: Tab; label: string }[] = [
  { id: "orders", label: "🧾 الطلبات" },
  { id: "menu", label: "☕ القائمة" },
  { id: "recurring", label: "🔁 المتكررة" },
  { id: "shops", label: "🏪 المحلات" },
];

export default function AdminPage() {
  const [pin, setPin] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("orders");
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (!saved) return setReady(true);
    api("/api/admin/login", { method: "POST", adminPin: saved })
      .then(() => setPin(saved))
      .catch(() => localStorage.removeItem(KEY))
      .finally(() => setReady(true));
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/admin/login", { method: "POST", adminPin: input });
      localStorage.setItem(KEY, input);
      setPin(input);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!ready) return <Spinner />;

  if (!pin) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
        <Brand size="lg" />
        <form onSubmit={login} className="card space-y-4 p-5">
          <h1 className="text-2xl font-extrabold">لوحة تحكم المقهى</h1>
          <div>
            <label className="label" htmlFor="pin">رمز المالك</label>
            <input id="pin" type="password" inputMode="numeric" className="input text-center text-2xl tracking-[0.4em]" dir="ltr" value={input} onChange={(e) => setInput(e.target.value)} autoFocus />
          </div>
          {error && <Alert kind="error">{error}</Alert>}
          <button className="btn-primary w-full text-lg" disabled={!input}>دخول</button>
        </form>
        <a href="/" className="text-center font-bold text-brand-700 underline">← صفحة الطلب للمحلات</a>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-brand-800 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Brand size="sm" light />
          <div className="flex items-center gap-2">
            {waiting > 0 && <span className="animate-pulse rounded-full bg-red-600 px-3 py-1 text-sm font-extrabold">{waiting} بانتظارك</span>}
            <button
              className="rounded-xl bg-white/10 px-3 py-2 text-sm font-bold"
              onClick={() => {
                localStorage.removeItem(KEY);
                setPin(null);
              }}
            >
              خروج
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-12 shrink-0 rounded-t-2xl px-4 text-base font-extrabold ${tab === t.id ? "bg-brand-50 text-brand-900" : "text-brand-100"}`}
            >
              {t.label}
              {t.id === "orders" && waiting > 0 ? ` (${waiting})` : ""}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-4">
        {/* Queue stays mounted so polling + sound alerts keep working on other tabs */}
        <div className={tab === "orders" ? "" : "hidden"}>
          <OrdersQueue pin={pin} onCounts={setWaiting} />
        </div>
        {tab === "menu" && <MenuManager pin={pin} />}
        {tab === "recurring" && <RecurringUpcoming pin={pin} />}
        {tab === "shops" && <ShopsPanel pin={pin} />}
      </main>
    </div>
  );
}
