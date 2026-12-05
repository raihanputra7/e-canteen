-- Migration 0009: Kantin-Pay Wallet System, Top-Ups, Tenant Balance & Withdrawals, Dynamic QRIS, and Demo Pricing

-- 1. Extend platform_settings for static QRIS payload & demo rounding units
alter table public.platform_settings
  add column if not exists static_qris_payload text;

alter table public.platform_settings
  drop constraint if exists platform_settings_rounding_unit_check;

alter table public.platform_settings
  add constraint platform_settings_rounding_unit_check
  check (rounding_unit in (1, 10, 50, 100, 500, 1000));

-- 2. Add wallet_balance to profiles (mahasiswa/kurir) and tenants (penjual)
alter table public.profiles
  add column if not exists wallet_balance numeric(12,2) not null default 0 check (wallet_balance >= 0);

alter table public.tenants
  add column if not exists wallet_balance numeric(12,2) not null default 0 check (wallet_balance >= 0);

create or replace function public.my_wallet_balance()
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select wallet_balance from public.profiles where id = auth.uid();
$$;

create or replace function public.tenant_wallet_balance(p_tenant_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select wallet_balance from public.tenants where id = p_tenant_id;
$$;

-- Prevent self-modification of wallet_balance via direct client updates
drop policy if exists "profiles_update_own_no_role" on public.profiles;
create policy "profiles_update_own_no_role" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.my_role()
    and tenant_approval_status = public.my_tenant_approval_status()
    and wallet_balance = public.my_wallet_balance()
  );

drop policy if exists "tenants_owner_update" on public.tenants;
create policy "tenants_owner_update" on public.tenants
  for update using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and booth_id is not distinct from public.tenant_booth_id(id)
    and wallet_balance = public.tenant_wallet_balance(id)
  );

-- 3. Allow 'wallet' payment_method on orders
alter table public.orders
  drop constraint if exists orders_payment_method_check;

alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('qris', 'cash', 'wallet'));

-- 4. Wallet ledger, top-up requests, and tenant withdrawals
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete cascade,
  kind text not null check (
    kind in ('topup', 'order_payment', 'order_refund', 'tenant_earning', 'courier_earning', 'withdrawal')
  ),
  direction text not null check (direction in ('credit', 'debit')),
  amount numeric(12,2) not null check (amount > 0),
  description text not null,
  reference_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists wallet_tx_user_idx on public.wallet_transactions (user_id, created_at desc);
create index if not exists wallet_tx_tenant_idx on public.wallet_transactions (tenant_id, created_at desc);

create table if not exists public.wallet_topups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 1),
  proof_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists wallet_topups_user_idx on public.wallet_topups (user_id, created_at desc);

create table if not exists public.tenant_withdrawals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 1),
  destination_info text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Update create_order RPC: support 'wallet' instant payment + demo delivery fee Rp30
drop function if exists public.create_order(uuid, jsonb, text, text, text, text, text);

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
  v_grand_total numeric(12,2);
  v_payment_status text := 'unpaid';
  v_seq integer;
  v_order_code text;
  v_order public.orders%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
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
    v_delivery_fee := 30;
    v_delivery_status := 'waiting_courier';
  end if;

  if p_payment_method not in ('qris', 'cash', 'wallet') then
    raise exception 'Metode pembayaran tidak valid.';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang pesanan tidak boleh kosong.';
  end if;

  select * into v_tenant from public.tenants where id = p_tenant_id for update;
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

  if p_payment_method <> 'wallet' then
    select count(*) into v_active_unpaid_count
    from public.orders
    where buyer_id = v_uid
      and order_status = 'pending'
      and payment_status in ('unpaid', 'awaiting_verification');

    if v_active_unpaid_count >= 2 then
      raise exception 'Maksimal 2 pesanan aktif yang belum dibayar.';
    end if;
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

  v_grand_total := v_total_buyer + v_delivery_fee;

  if p_payment_method = 'wallet' then
    if v_profile.wallet_balance < v_grand_total then
      raise exception 'Saldo Kantin-Pay tidak mencukupi. Silakan Top Up terlebih dahulu.';
    end if;
    v_payment_status := 'paid';
  end if;

  insert into public.orders (
    order_code, buyer_id, tenant_id, order_type, table_number,
    subtotal_base_amount, markup_percent, markup_amount, total_amount,
    order_status, payment_method, payment_status, notes,
    delivery_location, delivery_fee, delivery_status
  ) values (
    v_order_code, v_uid, p_tenant_id, p_order_type, p_table_number,
    v_total_base, v_settings.markup_percent, v_total_markup, v_grand_total,
    'pending', p_payment_method, v_payment_status, p_notes,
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

  if p_payment_method = 'wallet' then
    update public.profiles
    set wallet_balance = wallet_balance - v_grand_total
    where id = v_uid;

    insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
    values (
      v_uid,
      'order_payment',
      'debit',
      v_grand_total,
      'Pembayaran pesanan ' || v_order_code || ' (' || v_tenant.name || ')',
      v_order.id
    );

    if v_total_base > 0 then
      update public.tenants
      set wallet_balance = wallet_balance + v_total_base
      where id = p_tenant_id;

      insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
      values (
        p_tenant_id,
        'tenant_earning',
        'credit',
        v_total_base,
        'Penjualan pesanan ' || v_order_code || ' (Kantin-Pay)',
        v_order.id
      );
    end if;
  end if;

  return v_order;
end;
$$;

-- 6. Trigger: when QRIS or Cash order transitions to 'paid', credit tenant's wallet_balance
create or replace function public.credit_tenant_on_order_paid()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.payment_status = 'paid'
     and old.payment_status is distinct from 'paid'
     and new.payment_method <> 'wallet'
     and new.subtotal_base_amount > 0 then
    update public.tenants
    set wallet_balance = wallet_balance + new.subtotal_base_amount
    where id = new.tenant_id;

    insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
    values (
      new.tenant_id,
      'tenant_earning',
      'credit',
      new.subtotal_base_amount,
      'Penjualan pesanan ' || new.order_code || ' (' || upper(new.payment_method) || ')',
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_credit_tenant_on_order_paid on public.orders;
create trigger trg_credit_tenant_on_order_paid
  after update of payment_status on public.orders
  for each row execute function public.credit_tenant_on_order_paid();

-- 7. Update update_delivery_status RPC to credit courier's wallet_balance on completion
drop function if exists public.update_delivery_status(uuid, text, text);

create or replace function public.update_delivery_status(
  p_order_id uuid,
  p_next_status text,
  p_proof_path text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
  v_proof text := nullif(trim(coalesce(p_proof_path, '')), '');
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

  if p_next_status = 'delivered' then
    v_proof := coalesce(v_proof, nullif(trim(coalesce(v_order.delivery_proof_path, '')), ''));
    if v_proof is null then
      raise exception 'Bukti foto pengantaran wajib diunggah sebelum menyelesaikan pesanan.';
    end if;
  end if;

  update public.orders
  set delivery_status = p_next_status,
      delivery_proof_path = coalesce(v_proof, delivery_proof_path),
      order_status = case
        when p_next_status = 'delivered' then 'completed'
        else order_status
      end
  where id = p_order_id
  returning * into v_order;

  if p_next_status = 'delivered' and v_order.delivery_fee > 0 then
    update public.profiles
    set wallet_balance = wallet_balance + v_order.delivery_fee
    where id = v_uid;

    insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
    values (
      v_uid,
      'courier_earning',
      'credit',
      v_order.delivery_fee,
      'Ongkir pengantaran pesanan ' || v_order.order_code,
      v_order.id
    );
  end if;

  return v_order;
end;
$$;

-- 8. Admin RPCs for Top-Up & Tenant Withdrawal verification
create or replace function public.review_wallet_topup(
  p_topup_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.wallet_topups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_topup public.wallet_topups%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memverifikasi top up.';
  end if;

  select * into v_topup from public.wallet_topups where id = p_topup_id for update;
  if not found then
    raise exception 'Data top up tidak ditemukan.';
  end if;
  if v_topup.status <> 'pending' then
    raise exception 'Top up ini sudah diproses sebelumnya.';
  end if;

  if p_approve then
    update public.wallet_topups
    set status = 'approved',
        rejection_reason = null,
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_topup_id
    returning * into v_topup;

    update public.profiles
    set wallet_balance = wallet_balance + v_topup.amount
    where id = v_topup.user_id;

    insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
    values (
      v_topup.user_id,
      'topup',
      'credit',
      v_topup.amount,
      'Top Up Kantin-Pay disetujui admin',
      v_topup.id
    );
  else
    update public.wallet_topups
    set status = 'rejected',
        rejection_reason = nullif(trim(coalesce(p_reason, '')), ''),
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_topup_id
    returning * into v_topup;
  end if;

  return v_topup;
end;
$$;

create or replace function public.request_tenant_withdrawal(
  p_tenant_id uuid,
  p_amount numeric,
  p_destination text
)
returns public.tenant_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant public.tenants%rowtype;
  v_dest text := nullif(trim(coalesce(p_destination, '')), '');
  v_wd public.tenant_withdrawals%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;
  if p_amount is null or p_amount < 1 then
    raise exception 'Nominal penarikan tidak valid.';
  end if;
  if v_dest is null then
    raise exception 'Tujuan pencairan (rekening / e-wallet) wajib diisi.';
  end if;

  select * into v_tenant from public.tenants where id = p_tenant_id for update;
  if not found or v_tenant.owner_id <> v_uid then
    raise exception 'Anda tidak memiliki akses ke stan ini.';
  end if;
  if v_tenant.wallet_balance < p_amount then
    raise exception 'Saldo stan tidak mencukupi.';
  end if;

  update public.tenants
  set wallet_balance = wallet_balance - p_amount
  where id = p_tenant_id;

  insert into public.tenant_withdrawals (tenant_id, owner_id, amount, destination_info)
  values (p_tenant_id, v_uid, p_amount, v_dest)
  returning * into v_wd;

  insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
  values (
    p_tenant_id,
    'withdrawal',
    'debit',
    p_amount,
    'Pengajuan pencairan saldo ke ' || v_dest,
    v_wd.id
  );

  return v_wd;
end;
$$;

create or replace function public.review_tenant_withdrawal(
  p_withdrawal_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.tenant_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_wd public.tenant_withdrawals%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memproses pencairan saldo.';
  end if;

  select * into v_wd from public.tenant_withdrawals where id = p_withdrawal_id for update;
  if not found then
    raise exception 'Data pencairan tidak ditemukan.';
  end if;
  if v_wd.status <> 'pending' then
    raise exception 'Pencairan ini sudah diproses.';
  end if;

  if p_approve then
    update public.tenant_withdrawals
    set status = 'approved',
        rejection_reason = null,
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_withdrawal_id
    returning * into v_wd;
  else
    update public.tenant_withdrawals
    set status = 'rejected',
        rejection_reason = nullif(trim(coalesce(p_reason, '')), ''),
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_withdrawal_id
    returning * into v_wd;

    update public.tenants
    set wallet_balance = wallet_balance + v_wd.amount
    where id = v_wd.tenant_id;

    insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
    values (
      v_wd.tenant_id,
      'order_refund',
      'credit',
      v_wd.amount,
      'Pengembalian dana pencairan ditolak',
      v_wd.id
    );
  end if;

  return v_wd;
end;
$$;

-- 9. RLS for wallet tables & topup-proofs storage bucket
alter table public.wallet_transactions enable row level security;
alter table public.wallet_topups enable row level security;
alter table public.tenant_withdrawals enable row level security;

drop policy if exists "wallet_tx_select_scope" on public.wallet_transactions;
create policy "wallet_tx_select_scope" on public.wallet_transactions
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.tenants t
      where t.id = tenant_id and t.owner_id = auth.uid()
    )
  );

drop policy if exists "wallet_topups_select_scope" on public.wallet_topups;
create policy "wallet_topups_select_scope" on public.wallet_topups
  for select to authenticated using (
    user_id = auth.uid() or public.is_admin()
  );

drop policy if exists "wallet_topups_insert_own" on public.wallet_topups;
create policy "wallet_topups_insert_own" on public.wallet_topups
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'pending'
  );

drop policy if exists "tenant_withdrawals_select_scope" on public.tenant_withdrawals;
create policy "tenant_withdrawals_select_scope" on public.tenant_withdrawals
  for select to authenticated using (
    owner_id = auth.uid() or public.is_admin()
  );

-- Private storage bucket for topup payment proofs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('topup-proofs', 'topup-proofs', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "topup_proofs_user_upload" on storage.objects;
create policy "topup_proofs_user_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'topup-proofs'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

drop policy if exists "topup_proofs_authorized_read" on storage.objects;
create policy "topup_proofs_authorized_read" on storage.objects
  for select to authenticated using (
    bucket_id = 'topup-proofs'
    and (
      public.is_admin()
      or (storage.foldername(storage.objects.name))[1] = auth.uid()::text
    )
  );
