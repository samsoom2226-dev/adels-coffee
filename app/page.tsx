"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { MenuView } from "@/components/MenuView";
import { useCart } from "@/components/providers/CartProvider";
import { useSession } from "@/components/providers/SessionProvider";
import { Alert, Spinner, StatusBadge } from "@/components/ui";
import { useLoyalty, useMenu, useOrders } from "@/lib/client/hooks";
import { cartFromOrder, reorderNotice } from "@/lib/client/reorder";
import { fmtMoney } from "@/lib/labels";
import { formatDateTime } from "@/lib/time";

function Home() {
  const { session, leave } = useSession();
  const router = useRouter();
  const cart = useCart();
  const menu = useMenu();
  const loyalty = useLoyalty(session?.token);
  const orders = useOrders(session?.token, 30000);
  const shop = session!.shop;

  const lastOrder = orders.data?.find((o) => o.status !== "cancelled");
  const active = orders.data?.filter((o) => ["pending_approval", "new", "preparing", "out_for_delivery"].includes(o.status)) ?? [];
  const freeTotal = (loyalty.data ?? []).reduce((s, r) => s + r.freeAvailable, 0);

  function reorder() {
    if (!lastOrder || !menu.data) return;
    const { lines, skipped, changedPrice } = cartFromOrder(lastOrder, menu.data);
    cart.replace(lines);
    cart.setNotice(reorderNotice(skipped, changedPrice));
    router.push("/cart");
  }

  return (
    <div className="space-y-5">
      <div className="card space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-stone-500">التوصيل إلى</div>
            <div className="text-lg font-extrabold">{shop.name}</div>
            <div className="text-base text-stone-700">📍 {shop.locationNote}</div>
          </div>
          <Link href="/account" className="btn-ghost min-h-10 shrink-0 px-3 text-sm">تعديل</Link>
        </div>
        <button className="text-sm font-bold text-brand-700 underline" onClick={leave}>
          تبديل المحل / تسجيل الخروج
        </button>
      </div>

      {!shop.approved && (
        <Alert kind="warn">محلك جديد 👋 طلبك الأول سيظهر لعادل للموافقة، وبعد أول توصيل تُعتمد طلباتك تلقائياً.</Alert>
      )}

      {lastOrder && (
        <button onClick={reorder} disabled={!menu.data} className="btn-accent w-full flex-col !items-stretch gap-1 py-4 text-start">
          <span className="text-xl font-extrabold">🔁 أعد طلبي الأخير</span>
          <span className="text-sm font-medium">
            {lastOrder.lines.map((l) => `${l.qty}× ${l.nameAr}`).join("، ")} · {fmtMoney(lastOrder.total)}
          </span>
        </button>
      )}

      {active.length > 0 && (
        <Link href="/orders" className="card block space-y-2">
          <div className="font-extrabold text-brand-900">طلباتك الجارية</div>
          {active.slice(0, 3).map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-2">
              <span className="font-bold">
                #{o.number} {o.scheduledFor ? `· ${formatDateTime(o.scheduledFor)}` : ""}
              </span>
              <StatusBadge status={o.status} />
            </div>
          ))}
        </Link>
      )}

      {freeTotal > 0 && <Alert kind="success">🎁 لديك {freeTotal} كوب مجاني — طبّقه من السلة.</Alert>}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-brand-900">القائمة</h1>
        <Link href="/orders#recurring" className="text-sm font-bold text-brand-700 underline">طلباتي اليومية</Link>
      </div>

      {menu.error && <Alert kind="error">{menu.error}</Alert>}
      {menu.loading && !menu.data ? <Spinner /> : <MenuView products={menu.data ?? []} loyalty={loyalty.data ?? []} />}

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-20 px-4">
          <Link href="/cart" className="btn-primary mx-auto flex w-full max-w-xl justify-between text-lg shadow-lg">
            <span>🛒 السلة ({cart.count})</span>
            <span>إتمام الطلب ←</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <AppShell>
      <Home />
    </AppShell>
  );
}
