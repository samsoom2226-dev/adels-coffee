-- Adel's coffee — Supabase / Postgres schema (production data layer)
-- Mirrors lib/types.ts. The app ships with a zero-config JSON store (lib/server/db.ts);
-- run this migration when moving to Supabase and port readDb()/mutate() to these tables.

create extension if not exists "pgcrypto";

create type order_type   as enum ('instant', 'scheduled', 'recurring');
create type order_status as enum ('pending_approval', 'new', 'preparing', 'out_for_delivery', 'delivered', 'cancelled');

-- ── Menu ────────────────────────────────────────────────────────────────────
create table products (
  id                uuid primary key default gen_random_uuid(),
  name_ar           text not null check (length(trim(name_ar)) > 0),
  name_en           text,
  price             numeric(10,3) not null check (price >= 0),
  category          text not null,
  loyalty_threshold int  not null default 10 check (loyalty_threshold between 1 and 100),
  is_available      boolean not null default true,
  is_archived       boolean not null default false,  -- soft delete: keeps history valid
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ── Shops (customers) ───────────────────────────────────────────────────────
create table shops (
  id            uuid primary key default gen_random_uuid(),
  phone         text not null unique check (phone ~ '^[0-9]{8,15}$'),
  name          text not null,
  location_note text not null check (length(trim(location_note)) >= 4),
  lat           double precision check (lat between -90 and 90),
  lng           double precision check (lng between -180 and 180),
  pin_hash      text,
  approved      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table sessions (
  token      text primary key,
  shop_id    uuid not null references shops(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ── Recurring templates ─────────────────────────────────────────────────────
create table recurring_orders (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references shops(id) on delete cascade,
  time_of_day         time not null,                 -- wall clock in shop TZ
  days                smallint[] not null check (array_length(days, 1) > 0 and days <@ array[0,1,2,3,4,5,6]::smallint[]),
  paused              boolean not null default false,
  skip_dates          date[] not null default '{}',
  last_generated_date date,
  last_skip_reason    text,
  note                text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table recurring_order_lines (
  recurring_id uuid not null references recurring_orders(id) on delete cascade,
  product_id   uuid not null references products(id),
  name_ar      text not null,                         -- snapshot for removed items
  qty          int  not null check (qty between 1 and 100),
  primary key (recurring_id, product_id)
);

-- ── Orders ──────────────────────────────────────────────────────────────────
create sequence order_number_seq start 1001;

create table orders (
  id              uuid primary key default gen_random_uuid(),
  number          int  not null unique default nextval('order_number_seq'),
  shop_id         uuid not null references shops(id),
  shop_name       text not null,                      -- snapshots at order time
  shop_phone      text not null,
  location_note   text not null,
  lat             double precision,
  lng             double precision,
  type            order_type   not null,
  status          order_status not null,
  scheduled_for   timestamptz,                        -- always UTC
  recurring_id    uuid references recurring_orders(id) on delete set null,
  subtotal        numeric(10,3) not null check (subtotal >= 0),
  discount        numeric(10,3) not null default 0 check (discount >= 0),
  total           numeric(10,3) not null check (total >= 0),
  note            text,
  warnings        text[] not null default '{}',
  loyalty_accrued boolean not null default false,     -- idempotency guard
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (type = 'instant' or scheduled_for is not null)
);
create index orders_queue_idx on orders (status, coalesce(scheduled_for, created_at));
create index orders_shop_idx  on orders (shop_id, created_at desc);
-- one generated instance per template per day
create unique index orders_recurring_once_per_day
  on orders (recurring_id, ((scheduled_for at time zone 'Asia/Amman')::date))
  where recurring_id is not null;

create table order_lines (
  order_id          uuid not null references orders(id) on delete cascade,
  product_id        uuid not null references products(id),   -- products are archived, never hard-deleted when referenced
  name_ar           text not null,
  name_en           text,
  unit_price        numeric(10,3) not null check (unit_price >= 0),
  qty               int not null check (qty between 1 and 100),
  free_qty          int not null default 0 check (free_qty >= 0 and free_qty <= qty),
  loyalty_threshold int not null,
  primary key (order_id, product_id)
);

create table order_status_history (
  id       bigserial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  status   order_status not null,
  at       timestamptz not null default now()
);

-- ── Loyalty (per shop + product) ────────────────────────────────────────────
create table loyalty (
  shop_id        uuid not null references shops(id) on delete cascade,
  product_id     uuid not null references products(id),
  cups           int not null default 0 check (cups >= 0),
  free_available int not null default 0 check (free_available >= 0),  -- never negative
  free_redeemed  int not null default 0 check (free_redeemed >= 0),
  total_earned   int not null default 0 check (total_earned >= 0),
  primary key (shop_id, product_id)
);

-- ── Accrual on delivery (atomic, idempotent) ────────────────────────────────
create or replace function mark_order_delivered(p_order uuid)
returns void language plpgsql as $$
declare
  o orders%rowtype;
  l record;
  th int;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order not found'; end if;
  if o.status in ('delivered', 'cancelled') then raise exception 'order is final'; end if;

  update orders set status = 'delivered', updated_at = now() where id = p_order;
  insert into order_status_history(order_id, status) values (p_order, 'delivered');

  if not o.loyalty_accrued then
    for l in select * from order_lines where order_id = p_order loop
      continue when l.qty - l.free_qty <= 0;
      select coalesce(p.loyalty_threshold, l.loyalty_threshold) into th from products p where p.id = l.product_id;
      th := greatest(coalesce(th, l.loyalty_threshold, 10), 1);
      insert into loyalty(shop_id, product_id) values (o.shop_id, l.product_id) on conflict do nothing;
      update loyalty set
        free_available = free_available + (cups + (l.qty - l.free_qty)) / th,
        total_earned   = total_earned   + (cups + (l.qty - l.free_qty)) / th,
        cups           = (cups + (l.qty - l.free_qty)) % th
      where shop_id = o.shop_id and product_id = l.product_id;
    end loop;
    update orders set loyalty_accrued = true where id = p_order;
  end if;

  -- first confirmed delivery approves a new shop and releases its waiting orders
  update shops set approved = true, updated_at = now() where id = o.shop_id and not approved;
  update orders set status = 'new', updated_at = now() where shop_id = o.shop_id and status = 'pending_approval';
end $$;

-- RLS: the app talks to Postgres only from server routes using the service role.
alter table products enable row level security;
alter table shops enable row level security;
alter table sessions enable row level security;
alter table orders enable row level security;
alter table order_lines enable row level security;
alter table order_status_history enable row level security;
alter table recurring_orders enable row level security;
alter table recurring_order_lines enable row level security;
alter table loyalty enable row level security;
create policy "public can read live menu" on products for select using (not is_archived);
