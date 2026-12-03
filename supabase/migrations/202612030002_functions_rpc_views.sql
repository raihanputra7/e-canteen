-- Migration 0002: Triggers, helper functions, RPCs, and views

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'buyer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.my_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_menus_updated_at
  before update on public.menus
  for each row execute function public.touch_updated_at();

create trigger touch_orders_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

create trigger touch_platform_settings_updated_at
  before update on public.platform_settings
  for each row execute function public.touch_updated_at();

create trigger touch_tenant_ads_updated_at
  before update on public.tenant_ads
  for each row execute function public.touch_updated_at();

create or replace function public.create_order(
  p_tenant_id uuid,
  p_items jsonb,
  p_order_type text,
  p_table_number text default null,
  p_payment_method text default 'qris',
  p_notes text default null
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

  if p_order_type not in ('dine_in', 'takeaway') then
    raise exception 'Tipe pesanan tidak valid.';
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

  -- Lock tenant's today counter safely
  perform pg_advisory_xact_lock(hashtext(p_tenant_id::text || v_today_jakarta::text));

  select coalesce(max(substring(order_code from 3)::integer), 0) + 1
  into v_seq
  from public.orders
  where tenant_id = p_tenant_id
    and (created_at at time zone 'Asia/Jakarta')::date = v_today_jakarta;

  v_order_code := 'V-' || lpad(v_seq::text, 3, '0');

  -- Pre-validate all items & compute totals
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
    order_status, payment_method, payment_status, notes
  ) values (
    v_order_code, v_uid, p_tenant_id, p_order_type, p_table_number,
    v_total_base, v_settings.markup_percent, v_total_markup, v_total_buyer,
    'pending', p_payment_method, 'unpaid', p_notes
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

create or replace function public.auto_cancel_unpaid_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.orders
  set order_status = 'cancelled',
      notes = coalesce(notes || ' | ', '') || 'Dibatalkan otomatis (melebihi batas waktu 15 menit)'
  where order_status = 'pending'
    and payment_status = 'unpaid'
    and created_at < now() - interval '15 minutes';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Schedule via pg_cron if available in Supabase Cloud:
-- select cron.schedule('auto-cancel-unpaid', '* * * * *', $$select public.auto_cancel_unpaid_orders();$$);

create or replace view public.tenant_ratings as
select
  t.id as tenant_id,
  coalesce(round(avg(r.rating)::numeric, 2), 0) as average_rating,
  count(r.id)::integer as review_count
from public.tenants t
left join public.reviews r on r.tenant_id = t.id and r.status = 'approved'
group by t.id;

create or replace function public.daily_sales(p_tenant_id uuid, p_date date)
returns table (
  total_base_revenue numeric,
  total_markup_amount numeric,
  total_portions bigint,
  completed_orders bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(sum(o.subtotal_base_amount), 0) as total_base_revenue,
    coalesce(sum(o.markup_amount), 0) as total_markup_amount,
    coalesce((
      select sum(oi.quantity)
      from public.order_items oi
      join public.orders o2 on o2.id = oi.order_id
      where o2.tenant_id = p_tenant_id
        and o2.order_status = 'completed'
        and o2.payment_status = 'paid'
        and (o2.created_at at time zone 'Asia/Jakarta')::date = p_date
    ), 0) as total_portions,
    count(o.id) as completed_orders
  from public.orders o
  where o.tenant_id = p_tenant_id
    and o.order_status = 'completed'
    and o.payment_status = 'paid'
    and (o.created_at at time zone 'Asia/Jakarta')::date = p_date;
$$;

create or replace function public.admin_peak_hours(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengakses analitik.';
  end if;

  select jsonb_build_object(
    'summary', (
      select jsonb_build_object(
        'total_orders', count(*),
        'total_buyer_amount', coalesce(sum(total_amount), 0),
        'total_seller_base', coalesce(sum(subtotal_base_amount), 0),
        'total_markup_revenue', coalesce(sum(markup_amount), 0)
      )
      from public.orders
      where order_status <> 'cancelled'
        and (created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
    ),
    'hourly', coalesce((
      select jsonb_agg(row_to_json(h))
      from (
        select
          extract(hour from (created_at at time zone 'Asia/Jakarta'))::integer as hour,
          count(*)::integer as orders_count,
          coalesce(sum(total_amount), 0) as buyer_total
        from public.orders
        where order_status <> 'cancelled'
          and (created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
        group by 1
        order by 1
      ) h
    ), '[]'::jsonb),
    'by_tenant', coalesce((
      select jsonb_agg(row_to_json(bt))
      from (
        select
          t.id as tenant_id,
          t.name as tenant_name,
          count(o.id)::integer as orders_count,
          coalesce(sum(o.subtotal_base_amount), 0) as seller_base,
          coalesce(sum(o.markup_amount), 0) as markup_revenue
        from public.tenants t
        left join public.orders o on o.tenant_id = t.id
          and o.order_status <> 'cancelled'
          and (o.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
        group by t.id, t.name
        order by orders_count desc
      ) bt
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
