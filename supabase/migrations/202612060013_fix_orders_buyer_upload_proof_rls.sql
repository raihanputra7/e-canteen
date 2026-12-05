-- Migration 0013: Allow buyers to upload QRIS payment proof even after tenant moves order to 'processing'/'ready'/'completed' (as long as not cancelled/paid), while preserving buyer cancel permission.

drop policy if exists "orders_buyer_upload_proof" on public.orders;

create policy "orders_buyer_upload_proof" on public.orders
  for update using (buyer_id = auth.uid())
  with check (
    buyer_id = auth.uid()
    and (
      (
        payment_method = 'qris'
        and order_status <> 'cancelled'
        and payment_status in ('unpaid', 'awaiting_verification', 'rejected')
      )
      or (
        order_status = 'cancelled'
        and payment_status in ('unpaid', 'rejected')
      )
    )
  );
