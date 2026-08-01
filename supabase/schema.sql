-- =============================================
-- Rosewood Scents — Supabase Schema
-- Run this in Supabase SQL Editor
-- =============================================

-- Profiles (extends auth.users)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz default now()
);
alter table profiles enable row level security;
create policy if not exists "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy if not exists "Users can update own profile" on profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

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

-- Abandoned Checkouts (for guest checkout leads)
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

-- Categories
create table if not exists categories (
  id serial primary key,
  name text not null,
  slug text not null unique,
  description text
);
alter table categories enable row level security;
create policy if not exists "Public read categories" on categories for select using (true);

-- Perfumes
create table if not exists perfumes (
  id serial primary key,
  name text not null,
  slug text not null unique,
  description text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  image_urls text[] default '{}',
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  is_featured boolean not null default false,
  created_at timestamptz default now()
);
alter table perfumes enable row level security;
create policy if not exists "Public read perfumes" on perfumes for select using (true);
create policy if not exists "Admin manage perfumes" on perfumes using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);

-- Scent Notes
create table if not exists scent_notes (
  id serial primary key,
  name text not null,
  note_type text not null check (note_type in ('top', 'middle', 'base'))
);
alter table scent_notes enable row level security;
create policy if not exists "Public read scent notes" on scent_notes for select using (true);

-- Perfume ↔ Categories
create table if not exists perfume_categories (
  perfume_id int references perfumes on delete cascade,
  category_id int references categories on delete cascade,
  primary key (perfume_id, category_id)
);
alter table perfume_categories enable row level security;
create policy if not exists "Public read perfume_categories" on perfume_categories for select using (true);
create index if not exists perfume_categories_cat_idx on perfume_categories (category_id);

-- Perfume ↔ Scent Notes
create table if not exists perfume_notes (
  perfume_id int references perfumes on delete cascade,
  note_id int references scent_notes on delete cascade,
  primary key (perfume_id, note_id)
);
alter table perfume_notes enable row level security;
create policy if not exists "Public read perfume_notes" on perfume_notes for select using (true);
create index if not exists perfume_notes_note_idx on perfume_notes (note_id);

-- Cart Items
create table if not exists cart_items (
  id serial primary key,
  user_id uuid references auth.users on delete cascade not null,
  perfume_id int references perfumes on delete cascade not null,
  quantity int not null default 1 check (quantity > 0),
  created_at timestamptz default now(),
  unique (user_id, perfume_id)
);
alter table cart_items enable row level security;
create policy if not exists "Users manage own cart" on cart_items using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- User Favorites
create table if not exists user_favorites (
  user_id uuid references auth.users on delete cascade,
  perfume_id int references perfumes on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, perfume_id)
);
alter table user_favorites enable row level security;
create policy if not exists "Users manage own favorites" on user_favorites using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Orders
create table if not exists orders (
  id serial primary key,
  user_id uuid references auth.users on delete cascade,
  customer_name text,
  customer_email text,
  customer_phone text,
  public_token uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','processing','shipped','delivered','cancelled')),
  total_amount numeric(10,2) not null check (total_amount >= 0),
  shipping_name text,
  shipping_address text,
  shipping_city text,
  shipping_country text,
  stripe_session_id text,
  created_at timestamptz default now()
);
create unique index if not exists orders_public_token_idx on orders (public_token);
create index if not exists orders_user_id_idx on orders (user_id);
create index if not exists orders_created_at_idx on orders (created_at desc);

alter table orders enable row level security;
create policy if not exists "Users view own orders" on orders for select using (auth.uid() = user_id);
create policy if not exists "Admins read all orders" on orders for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));
create policy if not exists "Admins update orders" on orders for update
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

-- Order Items
create table if not exists order_items (
  id serial primary key,
  order_id int references orders on delete cascade not null,
  perfume_id int references perfumes on delete restrict not null,
  product_name text,
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0)
);
create index if not exists order_items_order_id_idx on order_items (order_id);
create index if not exists order_items_perfume_idx on order_items (perfume_id);

alter table order_items enable row level security;
create policy if not exists "Users view own order items" on order_items for select
  using (exists (select 1 from orders where orders.id = order_items.order_id and orders.user_id = auth.uid()));
create policy if not exists "Admins read all order items" on order_items for select
  using (exists (select 1 from orders o join profiles p on p.id = auth.uid()
                 where o.id = order_items.order_id and p.role = 'admin'));
