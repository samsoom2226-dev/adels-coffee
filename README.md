# ☕ Adel's coffee — «مقهى عادل»

A mobile-first Arabic (RTL) ordering app for a coffee shop on a main street. Nearby shops can order coffee without calling: one-tap reorder, scheduled and daily recurring orders, and a loyalty card for each product. Adel gets a live order queue with a sound alert and a menu editor.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Route Handlers (REST API) · zero-config JSON data store (with a matching Supabase SQL schema for production).

---

## Quick start

```bash
cd adels-coffee
npm install
cp .env.example .env.local   # optional – defaults work out of the box
npm run dev                  # http://localhost:3000
```

| URL | Who | Login |
|---|---|---|
| `/` | Shop workers | Phone number (demo: `0501111111` approved shop, `0502222222` pending shop) |
| `/admin` | Adel (owner) | PIN `1234` (set `ADMIN_PIN`) |

On the first request the database is created at `data/db.json` and filled with seed data: 5 coffee items, 2 shops, one delivered order, one order waiting for approval, some loyalty progress and a daily 08:30 recurring order.
`npm run seed` resets it.

Production build: `npm run build && npm start`.

---

## Project structure

```
app/
  page.tsx                 Home: delivery location, "Reorder last order", active orders, menu + loyalty bars
  cart/page.tsx            Cart: qty, apply free cups, Now / Scheduled / Daily recurring, delivery review
  orders/page.tsx          History, live status, reorder, cancel (before cutoff), recurring management
  account/page.tsx         Shop name, delivery note, GPS pin, optional PIN, loyalty card, switch shop / sign out
  admin/page.tsx           Owner dashboard (tabs: Orders · Menu · Recurring · Shops)
  api/
    auth/lookup|signin|session   Phone sign-in (no OTP), optional 4-digit PIN, sign out
    me                     GET/PATCH shop profile
    menu                   Public menu
    loyalty                Shop's loyalty balances
    orders, orders/[id]/cancel
    recurring, recurring/[id]    List / edit / pause / skip today / delete
    admin/login|orders|orders/[id]|menu|menu/[id]|recurring|shops|shops/[id]
components/                AppShell, SignIn, MenuView, RecurringCard, DayPicker, LocationPicker, ui, admin/*
lib/
  types.ts  config.ts  labels.ts  time.ts (timezone-safe)
  client/   api.ts hooks.ts (polling) reorder.ts
  server/   db.ts seed.ts auth.ts loyalty.ts orders.ts recurring.ts validate.ts http.ts
supabase/
  migrations/0001_init.sql  Postgres schema + mark_order_delivered() function
  seed.sql
scripts/reset-db.mjs
```

---

## How the main flows work

**Sign-in (no OTP):** the worker enters a phone number. A new number registers the shop: name, delivery note, optional GPS pin and optional PIN. A session token is saved in `localStorage`, so the worker stays signed in. **Switch shop** keeps that shop in a one-tap list on the device. **Sign out** cancels the token on the server.

**Approval:** with `NEW_SHOP_POLICY=approval`, orders from a new shop arrive as `pending_approval`. When Adel marks the shop's first delivery as `delivered`, the shop is approved and its other waiting orders move to `new`. Adel can also approve a shop by hand in the Shops tab. Set `instant` to skip approval.

**Loyalty (one counter per shop + product):** only paid cups count, and only when an order becomes `delivered`. The `loyaltyAccrued` flag stops a cup being counted twice. Each item's own `loyalty_threshold` applies, so 10 cups earn 1 free cup by default. Free cups are reserved when an order is placed, checked so the balance never goes below zero, and returned if the order is cancelled. Free cups don't earn more free cups.

**Order timing:**
- `instant`: arrives right away.
- `scheduled`: date and time in the shop's timezone, stored as UTC. It must be at least 30 minutes ahead and at most 14 days away.
- `recurring`: a template with a time of day, active days, pause/resume and "skip today". The polling endpoints turn it into a real order 30 minutes before the due time, so no cron job is needed. A unique-per-day guard prevents duplicates.

**Owner dashboard:** the queue polls every 5 seconds. Optional sound alert (Web Audio, no files needed; the browser needs one tap to allow it). New orders are highlighted and the tab title shows a count. Filters by type and status. One tap moves an order to the next step: `new → preparing → out_for_delivery → delivered`, or cancels it.

### Edge cases handled
| Case | Behaviour |
|---|---|
| Edit/cancel a recurring order close to its time | Inside the 30-minute cutoff (`NEXT_PUBLIC_PREP_CUTOFF_MIN`), today's order is locked. Skipping is refused, and edits or resuming take effect **from tomorrow** (no surprise order). |
| Cancel a scheduled order | Allowed only while `new`/`pending_approval` and before the cutoff. The same rule is shared by the client and server (`customerCancelState`). |
| Negative loyalty balance | Free cups are checked when the order is placed, and `freeQty ≤ qty` is enforced. The SQL also has `CHECK (free_available >= 0)`. |
| Timezones | All schedules use wall-clock time in `NEXT_PUBLIC_SHOP_TZ` (default `Asia/Amman`) and are converted to UTC with a DST-safe conversion. The server's and the phone's timezones don't matter. |
| Edited menu item | Each order stores the name, price and loyalty threshold at the time of ordering, so history stays accurate. Carts and reorders always use current prices, and the user is told if a price changed. |
| Removed / out-of-stock item | Delete **archives** an item that past orders, recurring orders or loyalty still refer to. Reorder skips such items with a notice. The cart marks them and blocks checkout. Recurring orders skip them with a warning, and skip the whole day if nothing is left. The server re-checks every order against the current menu. |
| Server asleep at recurring time | An order is still created up to 60 minutes late. After that the day is marked "missed" instead of sending a stale order. |

---

## Environment variables
See `.env.example`: `ADMIN_PIN`, `NEW_SHOP_POLICY`, `NEXT_PUBLIC_SHOP_TZ`, `NEXT_PUBLIC_PREP_CUTOFF_MIN`, `NEXT_PUBLIC_CURRENCY`, `DATA_FILE`.

## Moving to Supabase
The JSON store suits a single server (VPS, Docker, or `next start`). For serverless or multiple instances:
1. Run `supabase/migrations/0001_init.sql` and then `supabase/seed.sql`.
2. Re-implement `readDb()`/`mutate()` in `lib/server/db.ts` (or the individual route handlers) using `@supabase/supabase-js` with the service-role key. Calls run on the server only, and RLS is enabled.
3. Use `mark_order_delivered(order_id)` for an atomic delivery, loyalty and approval update.

## MVP security notes
There's no OTP, by design. Shops can set a 4-digit PIN to stop other people signing in with their number. Change `ADMIN_PIN` before going live, and serve the app over HTTPS.
