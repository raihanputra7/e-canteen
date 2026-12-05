-- Migration 0014: Prevent premature tenant completion on Antar Kurir orders and shorten auto-cancel window to 5 minutes

-- 1. Block setting order_status = 'completed' on delivery orders unless delivery_status = 'delivered'
create or replace function public.guard_delivery_order_completion()
returns trigger
language plpgsql
as $$
begin
  if new.order_type = 'delivery'
     and new.order_status = 'completed'
     and coalesce(new.delivery_status, '') <> 'delivered' then
    raise exception 'Pesanan Antar Kurir hanya dapat diselesaikan setelah kurir menyelesaikan pengantaran.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_delivery_order_completion on public.orders;
create trigger trg_guard_delivery_order_completion
  before update of order_status on public.orders
  for each row execute function public.guard_delivery_order_completion();

-- 2. Auto-cancel unpaid pending orders after 5 minutes (callable by cron & authenticated clients)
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
      notes = coalesce(notes || ' | ', '') || 'Dibatalkan otomatis (melebihi batas waktu bayar 5 menit)'
  where order_status = 'pending'
    and payment_status = 'unpaid'
    and created_at < now() - interval '5 minutes';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.auto_cancel_unpaid_orders() to authenticated;
