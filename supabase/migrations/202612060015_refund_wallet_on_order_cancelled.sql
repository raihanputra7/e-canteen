-- Migration 0015: Refund buyer Kantin-Pay wallet and reverse tenant/platform credits when a paid order is rejected or cancelled

create or replace function public.refund_on_order_cancelled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.order_status = 'cancelled'
     and old.order_status is distinct from 'cancelled'
     and new.payment_status = 'paid' then
    if new.payment_method in ('wallet', 'qris') then
      if new.total_amount > 0 then
        update public.profiles
        set wallet_balance = wallet_balance + new.total_amount
        where id = new.buyer_id;

        insert into public.wallet_transactions (user_id, kind, direction, amount, description, reference_id)
        values (
          new.buyer_id,
          'order_refund',
          'credit',
          new.total_amount,
          'Pengembalian dana pesanan dibatalkan ' || new.order_code,
          new.id
        );
      end if;

      if new.subtotal_base_amount > 0 then
        update public.tenants
        set wallet_balance = wallet_balance - new.subtotal_base_amount
        where id = new.tenant_id;

        insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
        values (
          new.tenant_id,
          'order_refund',
          'debit',
          new.subtotal_base_amount,
          'Pembatalan penjualan pesanan ' || new.order_code,
          new.id
        );
      end if;

      if new.markup_amount > 0 then
        update public.platform_settings
        set platform_wallet_balance = greatest(0, platform_wallet_balance - new.markup_amount)
        where id = 1;

        insert into public.wallet_transactions (kind, direction, amount, description, reference_id)
        values (
          'order_refund',
          'debit',
          new.markup_amount,
          'Pengembalian biaya layanan pesanan dibatalkan ' || new.order_code,
          new.id
        );
      end if;
    elsif new.payment_method = 'cash' and new.markup_amount > 0 then
      update public.tenants
      set wallet_balance = wallet_balance + new.markup_amount
      where id = new.tenant_id;

      insert into public.wallet_transactions (tenant_id, kind, direction, amount, description, reference_id)
      values (
        new.tenant_id,
        'order_refund',
        'credit',
        new.markup_amount,
        'Pengembalian potongan biaya layanan pesanan tunai dibatalkan ' || new.order_code,
        new.id
      );

      update public.platform_settings
      set platform_wallet_balance = greatest(0, platform_wallet_balance - new.markup_amount)
      where id = 1;

      insert into public.wallet_transactions (kind, direction, amount, description, reference_id)
      values (
        'order_refund',
        'debit',
        new.markup_amount,
        'Pengembalian biaya layanan pesanan dibatalkan ' || new.order_code,
        new.id
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_refund_on_order_cancelled on public.orders;
create trigger trg_refund_on_order_cancelled
  after update of order_status on public.orders
  for each row execute function public.refund_on_order_cancelled();
