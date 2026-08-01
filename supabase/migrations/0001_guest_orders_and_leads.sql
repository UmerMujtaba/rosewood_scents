-- Rosewood Scents migration 0001: guest orders, abandoned checkouts, security fixes
-- Phase 0: Foundations for guest checkout + admin rebuild + security hardening

-- =============================================
-- GUEST ORDERS: make user_id nullable, add contact fields and public token
-- =============================================

alter table orders alter column user_id drop not null;

alter table orders add column if not exists customer_name text;
alter table orders add column if not exists customer_email text;
alter table orders add column if not exists customer_phone text;
alter table orders add column if not exists public_token uuid not null default gen_random_uuid();

create unique index if not exists orders_public_token_idx on orders (public_token);

-- =============================================
-- ABANDONED CHECKOUTS: capture leads from incomplete checkouts
-- =============================================

create table if not exists abandoned_checkouts (
  id uuid primary key default gen_random_uuid(),
  session_id text not null unique,
  customer_name text,
  customer_email text,
  customer_phone text,
  cart jsonb not null,
  cart_total numeric(10,2) not null,
  status text not null default 'open' check (status in ('open', 'contacted', 'recovered', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table abandoned_checkouts enable row level security;
-- no public policy: admin reads via service client only

-- =============================================
-- SECURITY FIX 1: drop the three world-open RLS policies
-- =============================================

drop policy if exists "Service role can manage profiles" on profiles;
drop policy if exists "Service role manage orders" on orders;
drop policy if exists "Service role manage order items" on order_items;

-- =============================================
-- SECURITY FIX 2: add the admin-scoped policies the app actually needs
-- =============================================

create policy if not exists "Admins read all orders" on orders for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy if not exists "Admins update orders" on orders for update
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy if not exists "Admins read all order items" on order_items for select
  using (exists (select 1 from orders o join profiles p on p.id = auth.uid()
                 where o.id = order_items.order_id and p.role = 'admin'));

create policy if not exists "Admins read all profiles" on profiles for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

-- =============================================
-- SECURITY FIX 3: prevent role self-assignment
-- =============================================

create or replace function public.prevent_role_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
     and not exists (select 1 from profiles where id = auth.uid() and role = 'admin')
  then raise exception 'role cannot be changed'; end if;
  return new;
end;
$$;

drop trigger if exists profiles_no_role_escalation on profiles;
create trigger profiles_no_role_escalation before update on profiles
  for each row execute procedure public.prevent_role_escalation();

-- =============================================
-- DATA INTEGRITY: constraints
-- =============================================

alter table order_items add constraint if not exists order_items_qty_positive check (quantity > 0);
alter table order_items add constraint if not exists order_items_price_nonneg check (unit_price >= 0);
alter table orders add constraint if not exists orders_total_nonneg check (total_amount >= 0);
alter table perfumes add constraint if not exists perfumes_price_nonneg check (price >= 0);
alter table perfumes add constraint if not exists perfumes_stock_nonneg check (stock_quantity >= 0);

-- =============================================
-- DATA INTEGRITY: indexes (eliminates N+1 and correlated subquery slowness)
-- =============================================

create index if not exists orders_user_id_idx on orders (user_id);
create index if not exists orders_created_at_idx on orders (created_at desc);
create index if not exists order_items_order_id_idx on order_items (order_id);
create index if not exists order_items_perfume_idx on order_items (perfume_id);
create index if not exists perfumes_is_featured_idx on perfumes (is_featured);
create index if not exists perfume_categories_cat_idx on perfume_categories (category_id);
create index if not exists perfume_notes_note_idx on perfume_notes (note_id);

-- =============================================
-- DATA INTEGRITY: stop cascade-deleting order history
-- =============================================

alter table order_items add column if not exists product_name text;

-- Drop and recreate the FK with on delete restrict instead of cascade
alter table order_items drop constraint if exists order_items_perfume_id_fkey;
alter table order_items add constraint order_items_perfume_id_fkey
  foreign key (perfume_id) references perfumes (id) on delete restrict;
