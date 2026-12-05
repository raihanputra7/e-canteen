-- Migration 0005: Tenant self-registration approval workflow & buyer cancel order policy

alter table public.profiles
  add column if not exists tenant_approval_status text not null default 'approved'
    check (tenant_approval_status in ('pending', 'approved', 'rejected')),
  add column if not exists requested_tenant_name text,
  add column if not exists rejection_reason text;

create or replace function public.my_tenant_approval_status()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select tenant_approval_status from public.profiles where id = auth.uid();
$$;

-- Update auth trigger: allow self-registration as buyer or pending tenant only (never admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested_role text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'buyer');
  v_full_name text := coalesce(new.raw_user_meta_data ->> 'full_name', '');
  v_phone text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone_number', '')), '');
  v_tenant_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'tenant_name', '')), '');
begin
  if v_requested_role = 'tenant' then
    insert into public.profiles (
      id,
      full_name,
      role,
      phone_number,
      is_profile_complete,
      tenant_approval_status,
      requested_tenant_name
    )
    values (
      new.id,
      v_full_name,
      'tenant',
      v_phone,
      true,
      'pending',
      v_tenant_name
    )
    on conflict (id) do nothing;
  else
    insert into public.profiles (
      id,
      full_name,
      role,
      is_profile_complete,
      tenant_approval_status
    )
    values (
      new.id,
      v_full_name,
      'buyer',
      false,
      'approved'
    )
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

-- Harden profiles RLS so users cannot self-promote to admin or self-approve as tenant
drop policy if exists "profiles_insert_own_buyer" on public.profiles;
create policy "profiles_insert_own_buyer" on public.profiles
  for insert with check (
    id = auth.uid()
    and role = 'buyer'
    and tenant_approval_status = 'approved'
  );

drop policy if exists "profiles_update_own_no_role" on public.profiles;
create policy "profiles_update_own_no_role" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.my_role()
    and tenant_approval_status = public.my_tenant_approval_status()
  );

-- Allow buyer to cancel own pending order if still unpaid or payment rejected
drop policy if exists "orders_buyer_cancel_pending" on public.orders;
create policy "orders_buyer_cancel_pending" on public.orders
  for update using (
    buyer_id = auth.uid()
    and order_status = 'pending'
    and payment_status in ('unpaid', 'rejected')
  )
  with check (
    buyer_id = auth.uid()
    and order_status = 'cancelled'
  );
