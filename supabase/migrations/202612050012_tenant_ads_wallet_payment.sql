-- Migration 0012: Tenant Ads Kantin-Pay Wallet Payment & Admin Refund

-- 1. Extend wallet_transactions.kind to include 'ad_payment' and 'ad_refund'
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_kind_check;

alter table public.wallet_transactions
  add constraint wallet_transactions_kind_check
  check (
    kind in (
      'topup',
      'order_payment',
      'order_refund',
      'tenant_earning',
      'courier_earning',
      'withdrawal',
      'platform_earning',
      'cash_commission',
      'ad_payment',
      'ad_refund'
    )
  );

-- 2. RPC: Tenant submits an ad campaign; deducts tenant wallet_balance and credits platform_wallet_balance
create or replace function public.submit_tenant_ad(
  p_tenant_id uuid,
  p_title text,
  p_placement text,
  p_fee_amount numeric,
  p_duration_days integer default 7
)
returns public.tenant_ads
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_title text := nullif(trim(coalesce(p_title, '')), '');
  v_tenant public.tenants%rowtype;
  v_ad public.tenant_ads%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;
  if v_title is null then
    raise exception 'Judul promosi wajib diisi.';
  end if;
  if p_placement not in ('top_banner', 'featured_booth') then
    raise exception 'Penempatan iklan tidak valid.';
  end if;
  if p_fee_amount is null or p_fee_amount < 1 then
    raise exception 'Biaya iklan minimal Rp1.';
  end if;
  if p_duration_days is null or p_duration_days < 1 then
    raise exception 'Durasi iklan minimal 1 hari.';
  end if;

  select * into v_tenant from public.tenants where id = p_tenant_id for update;
  if not found or v_tenant.owner_id <> v_uid then
    raise exception 'Anda tidak memiliki akses ke stan ini.';
  end if;

  if v_tenant.wallet_balance < p_fee_amount then
    raise exception 'Saldo Kantin-Pay stan tidak mencukupi untuk mengajukan iklan.';
  end if;

  update public.tenants
  set wallet_balance = wallet_balance - p_fee_amount
  where id = p_tenant_id;

  update public.platform_settings
  set platform_wallet_balance = platform_wallet_balance + p_fee_amount
  where id = 1;

  insert into public.tenant_ads (
    tenant_id, title, placement, fee_amount, starts_at, ends_at, status
  ) values (
    p_tenant_id,
    v_title,
    p_placement,
    p_fee_amount,
    now(),
    now() + make_interval(days => p_duration_days),
    'pending'
  ) returning * into v_ad;

  insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
  values (
    p_tenant_id,
    'ad_payment',
    'debit',
    p_fee_amount,
    'Pembayaran Tenant Ads: ' || v_title,
    v_ad.id
  );

  insert into public.wallet_transactions (kind, direction, amount, description, reference_id)
  values (
    'platform_earning',
    'credit',
    p_fee_amount,
    'Pendapatan Tenant Ads: ' || v_title || ' (' || v_tenant.name || ')',
    v_ad.id
  );

  return v_ad;
end;
$$;

-- 3. RPC: Admin reviews an ad campaign; refunds tenant if rejected
create or replace function public.review_tenant_ad(
  p_ad_id uuid,
  p_status text
)
returns public.tenant_ads
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ad public.tenant_ads%rowtype;
  v_prev_status text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memproses Tenant Ads.';
  end if;
  if p_status not in ('active', 'paused', 'rejected') then
    raise exception 'Status iklan tidak valid.';
  end if;

  select * into v_ad from public.tenant_ads where id = p_ad_id for update;
  if not found then
    raise exception 'Data iklan tidak ditemukan.';
  end if;

  v_prev_status := v_ad.status;

  update public.tenant_ads
  set status = p_status
  where id = p_ad_id
  returning * into v_ad;

  if p_status = 'rejected' and v_prev_status <> 'rejected' and v_ad.fee_amount > 0 then
    update public.tenants
    set wallet_balance = wallet_balance + v_ad.fee_amount
    where id = v_ad.tenant_id;

    update public.platform_settings
    set platform_wallet_balance = greatest(0, platform_wallet_balance - v_ad.fee_amount)
    where id = 1;

    insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
    values (
      v_ad.tenant_id,
      'ad_refund',
      'credit',
      v_ad.fee_amount,
      'Pengembalian biaya Tenant Ads ditolak: ' || v_ad.title,
      v_ad.id
    );
  end if;

  return v_ad;
end;
$$;
