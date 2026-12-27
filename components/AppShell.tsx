"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "./Brand";
import { useCart } from "./providers/CartProvider";
import { useSession } from "./providers/SessionProvider";
import { SignIn } from "./SignIn";
import { Spinner } from "./ui";

const NAV = [
  { href: "/", label: "القائمة", icon: "☕" },
  { href: "/cart", label: "السلة", icon: "🛒" },
  { href: "/orders", label: "طلباتي", icon: "🧾" },
  { href: "/account", label: "حسابي", icon: "🏪" },
];

/** Customer shell: brand header + large bottom navigation. Shows sign-in when signed out. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, session } = useSession();
  const { count } = useCart();
  const path = usePathname();

  if (!ready) return <Spinner />;
  if (!session) return <SignIn />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <header className="sticky top-0 z-20 border-b border-brand-200 bg-brand-50/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="الرئيسية">
            <Brand size="sm" />
          </Link>
          <Link
            href="/account"
            className="max-w-[45%] truncate rounded-full bg-white px-3 py-2 text-sm font-bold text-brand-900 ring-1 ring-brand-200"
          >
            🏪 {session.shop.name}
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 pb-32 pt-4">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm font-bold ${
                  active ? "text-brand-900" : "text-stone-500"
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {n.icon}
                </span>
                {n.label}
                {n.href === "/cart" && count > 0 && (
                  <span className="absolute top-1.5 start-[calc(50%+6px)] grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-extrabold text-white">
                    {count}
                  </span>
                )}
                {active && <span className="absolute top-0 h-1 w-10 rounded-b-full bg-brand-800" />}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
