-- Archives Collective: tables for the Neon (Postgres) database.
-- Run once in the Neon SQL editor, or let the setup script run it.

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists product_sizes (
  id serial primary key,
  product_id uuid not null references products(id) on delete cascade,
  size text not null,
  stock integer not null default 0 check (stock >= 0),
  unique (product_id, size)
);

create table if not exists orders (
  id uuid primary key,
  customer_name text not null,
  customer_whatsapp text not null,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
  total integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id serial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  size_id integer references product_sizes(id) on delete set null,
  product_name text not null,
  size text not null,
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0)
);
