-- Migration 0006: Student Courier Feature, KTM Validation, Delivery Orders, and Courier Ratings

create table if not exists public.couriers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  nim text not null,
  kelas text not null,
  prodi text not null,
  ktm_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  is_available boolean not null default true,
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists touch_couriers_updated_at on public.couriers;
create trigger touch_couriers_updated_at
  before update on public.couriers
  for each row execute function public.touch_updated_at();

-- Extend orders to support delivery by verified student couriers
alter table public.orders
  drop constraint if exists orders_order_type_check;

alter table public.orders
  add constraint orders_order_type_check
  check (order_type in ('dine_in', 'takeaway', 'delivery'));

alter table public.orders
  add column if not exists delivery_location text,
  add column if not exists delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  add column if not exists courier_id uuid references public.profiles(id) on delete set null,
  add column if not exists delivery_status text check (delivery_status in ('waiting_courier', 'picked_up', 'delivering', 'delivered'));

create index if not exists orders_courier_idx on public.orders (courier_id, created_at desc);
create index if not exists orders_delivery_open_idx
  on public.orders (order_type, delivery_status)
  where order_type = 'delivery';

-- Courier reviews & rating view
create table if not exists public.courier_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  courier_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text check (char_length(comment) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists courier_reviews_courier_idx
  on public.courier_reviews (courier_id, created_at desc);

create or replace view public.courier_ratings as
select
  c.user_id as courier_id,
  coalesce(round(avg(cr.rating)::numeric, 2), 0) as average_rating,
  count(cr.id)::integer as review_count,
  (
    select count(*)::integer
    from public.orders o
    where o.courier_id = c.user_id
      and o.order_type = 'delivery'
      and o.delivery_status = 'delivered'
  ) as completed_deliveries
from public.couriers c
left join public.courier_reviews cr on cr.courier_id = c.user_id
group by c.user_id;

-- Helper: check whether current user is an approved student courier
create or replace function public.is_approved_courier()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.couriers c
    where c.user_id = auth.uid()
      and c.status = 'approved'
  );
$$;

-- Helper: return current user's courier application status without RLS recursion
create or replace function public.my_courier_status()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status from public.couriers where user_id = auth.uid();
$$;

-- Update create_order RPC to support 'delivery' and p_delivery_location without overload ambiguity
drop function if exists public.create_order(uuid, jsonb, text, text, text, text);

create or replace function public.create_order(
  p_tenant_id uuid,
  p_items jsonb,
  p_order_type text,
  p_table_number text default null,
  p_payment_method text default 'qris',
  p_notes text default null,
  p_delivery_location text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_tenant public.tenants%rowtype;
  v_settings public.platform_settings%rowtype;
  v_active_unpaid_count integer;
  v_now_jakarta timestamp := (now() at time zone 'Asia/Jakarta');
  v_today_jakarta date := v_now_jakarta::date;
  v_dow smallint := extract(dow from v_now_jakarta)::smallint;
  v_hours public.tenant_hours%rowtype;
  v_item jsonb;
  v_menu public.menus%rowtype;
  v_qty integer;
  v_unit_markup numeric(10,2);
  v_unit_buyer numeric(10,2);
  v_sub_base numeric(12,2);
  v_sub_buyer numeric(12,2);
  v_total_base numeric(12,2) := 0;
  v_total_markup numeric(12,2) := 0;
  v_total_buyer numeric(12,2) := 0;
  v_delivery_fee numeric(10,2) := 0;
  v_delivery_loc text := nullif(trim(coalesce(p_delivery_location, '')), '');
  v_delivery_status text := null;
  v_seq integer;
  v_order_code text;
  v_order public.orders%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found or v_profile.role <> 'buyer' then
    raise exception 'Hanya pembeli yang dapat membuat pesanan.';
  end if;
  if not v_profile.is_profile_complete then
    raise exception 'Lengkapi profil terlebih dahulu sebelum memesan.';
  end if;
  if v_profile.is_suspended then
    raise exception 'Akun Anda sedang ditangguhkan.';
  end if;

  if p_order_type not in ('dine_in', 'takeaway', 'delivery') then
    raise exception 'Tipe pesanan tidak valid.';
  end if;
  if p_order_type = 'delivery' then
    if v_delivery_loc is null then
      raise exception 'Lokasi pengantaran wajib diisi untuk pesanan Antar Kurir.';
    end if;
    v_delivery_fee := 3000;
    v_delivery_status := 'waiting_courier';
  end if;

  if p_payment_method not in ('qris', 'cash') then
    raise exception 'Metode pembayaran tidak valid.';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang pesanan tidak boleh kosong.';
  end if;

  select * into v_tenant from public.tenants where id = p_tenant_id;
  if not found then
    raise exception 'Stan tidak ditemukan.';
  end if;
  if not v_tenant.is_open then
    raise exception 'Kios sedang tutup.';
  end if;

  if v_tenant.auto_close_outside_hours then
    select * into v_hours from public.tenant_hours
    where tenant_id = p_tenant_id and day_of_week = v_dow;
    if found and (
      v_hours.is_closed
      or v_hours.open_time is null
      or v_hours.close_time is null
      or v_now_jakarta::time < v_hours.open_time
      or v_now_jakarta::time > v_hours.close_time
    ) then
      raise exception 'Kios sedang tutup di luar jam operasional.';
    end if;
  end if;

  select count(*) into v_active_unpaid_count
  from public.orders
  where buyer_id = v_uid
    and order_status = 'pending'
    and payment_status in ('unpaid', 'awaiting_verification');

  if v_active_unpaid_count >= 2 then
    raise exception 'Maksimal 2 pesanan aktif yang belum dibayar.';
  end if;

  select * into v_settings from public.platform_settings where id = 1;
  if not found then
    v_settings.markup_percent := 5.00;
    v_settings.rounding_unit := 100;
  end if;

  perform pg_advisory_xact_lock(hashtext(p_tenant_id::text || v_today_jakarta::text));

  select coalesce(max(substring(order_code from 3)::integer), 0) + 1
  into v_seq
  from public.orders
  where tenant_id = p_tenant_id
    and (created_at at time zone 'Asia/Jakarta')::date = v_today_jakarta;

  v_order_code := 'V-' || lpad(v_seq::text, 3, '0');

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);
    if v_qty <= 0 then
      raise exception 'Jumlah item harus lebih dari 0.';
    end if;

    select * into v_menu
    from public.menus
    where id = (v_item ->> 'menu_id')::uuid
      and tenant_id = p_tenant_id;

    if not found then
      raise exception 'Menu tidak ditemukan pada stan ini.';
    end if;
    if not v_menu.is_available then
      raise exception 'Menu "%" sedang habis.', v_menu.name;
    end if;

    v_unit_markup := ceil((v_menu.price * v_settings.markup_percent / 100.0) / v_settings.rounding_unit) * v_settings.rounding_unit;
    v_unit_buyer := v_menu.price + v_unit_markup;
    v_sub_base := v_menu.price * v_qty;
    v_sub_buyer := v_unit_buyer * v_qty;

    v_total_base := v_total_base + v_sub_base;
    v_total_markup := v_total_markup + (v_unit_markup * v_qty);
    v_total_buyer := v_total_buyer + v_sub_buyer;
  end loop;

  insert into public.orders (
    order_code, buyer_id, tenant_id, order_type, table_number,
    subtotal_base_amount, markup_percent, markup_amount, total_amount,
    order_status, payment_method, payment_status, notes,
    delivery_location, delivery_fee, delivery_status
  ) values (
    v_order_code, v_uid, p_tenant_id, p_order_type, p_table_number,
    v_total_base, v_settings.markup_percent, v_total_markup, v_total_buyer + v_delivery_fee,
    'pending', p_payment_method, 'unpaid', p_notes,
    v_delivery_loc, v_delivery_fee, v_delivery_status
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_menu from public.menus where id = (v_item ->> 'menu_id')::uuid;
    v_unit_markup := ceil((v_menu.price * v_settings.markup_percent / 100.0) / v_settings.rounding_unit) * v_settings.rounding_unit;
    v_unit_buyer := v_menu.price + v_unit_markup;

    insert into public.order_items (
      order_id, menu_id, menu_name, quantity,
      unit_price, unit_markup_amount, unit_buyer_price,
      subtotal, subtotal_buyer, item_note
    ) values (
      v_order.id, v_menu.id, v_menu.name, v_qty,
      v_menu.price, v_unit_markup, v_unit_buyer,
      v_menu.price * v_qty, v_unit_buyer * v_qty, v_item ->> 'note'
    );
  end loop;

  return v_order;
end;
$$;

-- RPC: Approved courier claims an unclaimed delivery order
create or replace function public.claim_delivery_order(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;
  if not public.is_approved_courier() then
    raise exception 'Hanya kurir terverifikasi yang dapat mengambil pengantaran.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if v_order.order_type <> 'delivery' then
    raise exception 'Pesanan ini bukan pesanan antar kurir.';
  end if;
  if v_order.buyer_id = v_uid then
    raise exception 'Anda tidak dapat mengantar pesanan Anda sendiri.';
  end if;
  if v_order.courier_id is not null then
    raise exception 'Pesanan sudah diambil kurir lain.';
  end if;
  if v_order.order_status not in ('pending', 'processing', 'ready') then
    raise exception 'Status pesanan tidak dapat diambil untuk pengantaran.';
  end if;

  update public.orders
  set courier_id = v_uid
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- RPC: Assigned courier updates delivery progression
create or replace function public.update_delivery_status(p_order_id uuid, p_next_status text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;
  if p_next_status not in ('picked_up', 'delivering', 'delivered') then
    raise exception 'Status pengantaran tidak valid.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if v_order.courier_id <> v_uid then
    raise exception 'Anda bukan kurir untuk pesanan ini.';
  end if;
  if v_order.order_status = 'cancelled' then
    raise exception 'Pesanan sudah dibatalkan.';
  end if;

  update public.orders
  set delivery_status = p_next_status,
      order_status = case
        when p_next_status = 'delivered' then 'completed'
        else order_status
      end
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- RLS Policies for couriers, courier_reviews, orders, profiles, and KTM storage
alter table public.couriers enable row level security;
alter table public.courier_reviews enable row level security;

drop policy if exists "couriers_select_scope" on public.couriers;
create policy "couriers_select_scope" on public.couriers
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or status = 'approved'
  );

drop policy if exists "couriers_insert_own" on public.couriers;
create policy "couriers_insert_own" on public.couriers
  for insert to authenticated with check (
    user_id = auth.uid()
    and status = 'pending'
    and public.my_role() = 'buyer'
  );

drop policy if exists "couriers_update_own_pending" on public.couriers;
create policy "couriers_update_own_pending" on public.couriers
  for update to authenticated using (
    user_id = auth.uid()
  )
  with check (
    user_id = auth.uid()
    and (
      status = 'pending'
      or status = public.my_courier_status()
    )
  );

drop policy if exists "couriers_admin_all" on public.couriers;
create policy "couriers_admin_all" on public.couriers
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "courier_reviews_select_auth" on public.courier_reviews;
create policy "courier_reviews_select_auth" on public.courier_reviews
  for select to authenticated using (true);

drop policy if exists "courier_reviews_buyer_insert" on public.courier_reviews;
create policy "courier_reviews_buyer_insert" on public.courier_reviews
  for insert to authenticated with check (
    buyer_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.buyer_id = auth.uid()
        and o.courier_id = courier_id
        and o.order_type = 'delivery'
        and o.order_status = 'completed'
    )
  );

-- Allow buyers to view assigned courier name/phone and allow couriers to view delivery orders
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated using (
    id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.couriers c
      where c.user_id = profiles.id and c.status = 'approved'
    )
  );

drop policy if exists "orders_select_scope" on public.orders;
create policy "orders_select_scope" on public.orders
  for select using (
    buyer_id = auth.uid()
    or courier_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
    or (
      order_type = 'delivery'
      and courier_id is null
      and order_status in ('pending', 'processing', 'ready')
      and public.is_approved_courier()
    )
  );

drop policy if exists "order_items_select_via_order" on public.order_items;
create policy "order_items_select_via_order" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.buyer_id = auth.uid()
          or o.courier_id = auth.uid()
          or public.is_admin()
          or exists (select 1 from public.tenants t where t.id = o.tenant_id and t.owner_id = auth.uid())
          or (
            o.order_type = 'delivery'
            and o.courier_id is null
            and o.order_status in ('pending', 'processing', 'ready')
            and public.is_approved_courier()
          )
        )
    )
  );

-- Storage bucket for student KTM photos (private, 3MB max)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('courier-ktm', 'courier-ktm', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "courier_ktm_student_upload" on storage.objects;
create policy "courier_ktm_student_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'courier-ktm'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "courier_ktm_student_update" on storage.objects;
create policy "courier_ktm_student_update" on storage.objects
  for update to authenticated using (
    bucket_id = 'courier-ktm'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "courier_ktm_authorized_read" on storage.objects;
create policy "courier_ktm_authorized_read" on storage.objects
  for select to authenticated using (
    bucket_id = 'courier-ktm'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );
