-- Migration 0010: Student / Courier Kantin-Pay Withdrawal ("Tarik Saldo")

create table if not exists public.user_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 1),
  destination_info text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists user_withdrawals_user_idx
  on public.user_withdrawals (user_id, created_at desc);

alter table public.user_withdrawals enable row level security;

drop policy if exists "user_withdrawals_select_scope" on public.user_withdrawals;
create policy "user_withdrawals_select_scope" on public.user_withdrawals
  for select to authenticated using (
    user_id = auth.uid() or public.is_admin()
  );

create or replace function public.request_user_withdrawal(
  p_amount numeric,
  p_destination text
)
returns public.user_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_dest text := nullif(trim(coalesce(p_destination, '')), '');
  v_wd public.user_withdrawals%rowtype;
begin
  if v_uid is null then
    raise exception 'Pengguna belum login.';
  end if;
  if p_amount is null or p_amount < 1 then
    raise exception 'Nominal tarik saldo minimal Rp1.';
  end if;
  if v_dest is null then
    raise exception 'Tujuan pencairan (DANA / GoPay / Rekening) wajib diisi.';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profil pengguna tidak ditemukan.';
  end if;
  if v_profile.wallet_balance < p_amount then
    raise exception 'Saldo Kantin-Pay tidak mencukupi.';
  end if;

  update public.profiles
  set wallet_balance = wallet_balance - p_amount
  where id = v_uid;

  insert into public.user_withdrawals (user_id, amount, destination_info)
  values (v_uid, p_amount, v_dest)
  returning * into v_wd;

  insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
  values (
    v_uid,
    'withdrawal',
    'debit',
    p_amount,
    'Tarik saldo ke ' || v_dest,
    v_wd.id
  );

  return v_wd;
end;
$$;

create or replace function public.review_user_withdrawal(
  p_withdrawal_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.user_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_wd public.user_withdrawals%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memproses tarik saldo.';
  end if;

  select * into v_wd from public.user_withdrawals where id = p_withdrawal_id for update;
  if not found then
    raise exception 'Data tarik saldo tidak ditemukan.';
  end if;
  if v_wd.status <> 'pending' then
    raise exception 'Pengajuan tarik saldo ini sudah diproses.';
  end if;

  if p_approve then
    update public.user_withdrawals
    set status = 'approved',
        rejection_reason = null,
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_withdrawal_id
    returning * into v_wd;
  else
    update public.user_withdrawals
    set status = 'rejected',
        rejection_reason = nullif(trim(coalesce(p_reason, '')), ''),
        reviewed_by = v_admin,
        reviewed_at = now()
    where id = p_withdrawal_id
    returning * into v_wd;

    update public.profiles
    set wallet_balance = wallet_balance + v_wd.amount
    where id = v_wd.user_id;

    insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
    values (
      v_wd.user_id,
      'order_refund',
      'credit',
      v_wd.amount,
      'Pengembalian dana tarik saldo ditolak',
      v_wd.id
    );
  end if;

  return v_wd;
end;
$$;
