-- Migration 0008: Require courier delivery proof photo before completing delivery

alter table public.orders
  add column if not exists delivery_proof_path text;

-- Replace 2-arg function cleanly with 3-arg function (default p_proof_path = null)
drop function if exists public.update_delivery_status(uuid, text);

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

  return v_order;
end;
$$;

-- Private storage bucket for delivery proof photos (5 MB max)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('delivery-proofs', 'delivery-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "delivery_proofs_courier_upload" on storage.objects;
create policy "delivery_proofs_courier_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(storage.objects.name))[1]
        and o.courier_id = auth.uid()
    )
  );

drop policy if exists "delivery_proofs_authorized_read" on storage.objects;
create policy "delivery_proofs_authorized_read" on storage.objects
  for select to authenticated using (
    bucket_id = 'delivery-proofs'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(storage.objects.name))[1]
          and (
            o.buyer_id = auth.uid()
            or o.courier_id = auth.uid()
            or exists (
              select 1 from public.tenants t
              where t.id = o.tenant_id and t.owner_id = auth.uid()
            )
          )
      )
    )
  );
