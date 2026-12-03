-- Migration 0001: Core schema for E-Canteen Unpam Viktor

create extension if not exists "pgcrypto";

create type public.user_role as enum ('buyer', 'tenant', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'buyer',
  nim_nip text,
  phone_number text,
  is_profile_complete boolean not null default false,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  markup_percent numeric(5,2) not null default 5.00 check (markup_percent >= 5.00 and markup_percent <= 100.00),
  rounding_unit integer not null default 100 check (rounding_unit in (1, 50, 100, 500, 1000)),
  kantin_pay_name text not null default 'Kantin-Pay Unpam Viktor',
  kantin_pay_qris_url text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.booths (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  floor smallint not null default 1,
  tenant_id uuid unique,
  created_at timestamptz not null default now()
);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  booth_id uuid unique references public.booths(id) on delete set null,
  name text not null,
  description text,
  is_open boolean not null default true,
  auto_close_outside_hours boolean not null default false,
  logo_url text,
  created_at timestamptz not null default now()
);

alter table public.booths
  add constraint booths_tenant_fk
  foreign key (tenant_id) references public.tenants(id) on delete set null;

create table public.tenant_hours (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_closed boolean not null default false,
  unique (tenant_id, day_of_week)
);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  category text not null check (category in ('food', 'beverage', 'snack')),
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null,
  buyer_id uuid not null references public.profiles(id),
  tenant_id uuid not null references public.tenants(id),
  order_type text not null check (order_type in ('dine_in', 'takeaway')),
  table_number text,
  subtotal_base_amount numeric(12,2) not null check (subtotal_base_amount >= 0),
  markup_percent numeric(5,2) not null default 5.00 check (markup_percent >= 0),
  markup_amount numeric(12,2) not null default 0 check (markup_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  order_status text not null default 'pending'
    check (order_status in ('pending', 'processing', 'ready', 'completed', 'cancelled')),
  payment_method text not null check (payment_method in ('qris', 'cash')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'awaiting_verification', 'paid', 'rejected')),
  payment_proof_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index orders_code_per_tenant_day
  on public.orders (tenant_id, order_code, ((created_at at time zone 'Asia/Jakarta')::date));
create index orders_tenant_status_idx on public.orders (tenant_id, order_status, created_at desc);
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_id uuid not null references public.menus(id),
  menu_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  unit_markup_amount numeric(10,2) not null default 0,
  unit_buyer_price numeric(10,2) not null,
  subtotal numeric(12,2) not null,
  subtotal_buyer numeric(12,2) not null,
  item_note text
);

create table public.tenant_ads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  placement text not null check (placement in ('top_banner', 'featured_booth')),
  fee_amount numeric(12,2) not null default 0 check (fee_amount >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'paused', 'rejected', 'expired')),
  impressions_count integer not null default 0 check (impressions_count >= 0),
  clicks_count integer not null default 0 check (clicks_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tenant_ads_active_idx on public.tenant_ads (status, starts_at, ends_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id),
  tenant_id uuid not null references public.tenants(id),
  rating smallint not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text check (char_length(comment) <= 200),
  is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
