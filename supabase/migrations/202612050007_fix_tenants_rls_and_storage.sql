-- Migration 0007: Fix tenants_owner_update RLS subquery bug and fix storage.objects.name shadowing in Storage RLS policies.
-- Both storage.objects and public.tenants have a column named `name`, so unqualified `name` inside `from public.tenants t`
-- resolved to `t.name` instead of `storage.objects.name`. Qualify `storage.objects.name` explicitly!

create or replace function public.tenant_booth_id(p_tenant_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select booth_id from public.tenants where id = p_tenant_id;
$$;

drop policy if exists "tenants_owner_update" on public.tenants;
create policy "tenants_owner_update" on public.tenants
  for update using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and booth_id is not distinct from public.tenant_booth_id(id)
  );

-- MENU IMAGES BUCKET
drop policy if exists "menu_images_public_read" on storage.objects;
create policy "menu_images_public_read" on storage.objects
  for select using (bucket_id = 'menu-images');

drop policy if exists "menu_images_tenant_write" on storage.objects;
create policy "menu_images_tenant_write" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(storage.objects.name))[1]
        and t.owner_id = auth.uid()
    )
  );

drop policy if exists "menu_images_tenant_update" on storage.objects;
create policy "menu_images_tenant_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(storage.objects.name))[1]
        and t.owner_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(storage.objects.name))[1]
        and t.owner_id = auth.uid()
    )
  );

drop policy if exists "menu_images_tenant_delete" on storage.objects;
create policy "menu_images_tenant_delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(storage.objects.name))[1]
        and t.owner_id = auth.uid()
    )
  );

-- TENANT ASSETS BUCKET
drop policy if exists "tenant_assets_public_read" on storage.objects;
create policy "tenant_assets_public_read" on storage.objects
  for select using (bucket_id = 'tenant-assets');

drop policy if exists "tenant_assets_owner_or_admin_write" on storage.objects;
create policy "tenant_assets_owner_or_admin_write" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'tenant-assets'
    and (
      public.is_admin()
      or exists (
        select 1 from public.tenants t
        where t.id::text = (storage.foldername(storage.objects.name))[1]
          and t.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "tenant_assets_owner_or_admin_update" on storage.objects;
create policy "tenant_assets_owner_or_admin_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tenant-assets'
    and (
      public.is_admin()
      or exists (
        select 1 from public.tenants t
        where t.id::text = (storage.foldername(storage.objects.name))[1]
          and t.owner_id = auth.uid()
      )
    )
  )
  with check (
    bucket_id = 'tenant-assets'
    and (
      public.is_admin()
      or exists (
        select 1 from public.tenants t
        where t.id::text = (storage.foldername(storage.objects.name))[1]
          and t.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "tenant_assets_owner_or_admin_delete" on storage.objects;
create policy "tenant_assets_owner_or_admin_delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'tenant-assets'
    and (
      public.is_admin()
      or exists (
        select 1 from public.tenants t
        where t.id::text = (storage.foldername(storage.objects.name))[1]
          and t.owner_id = auth.uid()
      )
    )
  );

-- PAYMENT PROOFS BUCKET (also fix shadowing when joining tenants)
drop policy if exists "payment_proofs_buyer_upload" on storage.objects;
create policy "payment_proofs_buyer_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'payment-proofs'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(storage.objects.name))[1]
        and o.buyer_id = auth.uid()
    )
  );

drop policy if exists "payment_proofs_authorized_read" on storage.objects;
create policy "payment_proofs_authorized_read" on storage.objects
  for select to authenticated using (
    bucket_id = 'payment-proofs'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(storage.objects.name))[1]
          and (
            o.buyer_id = auth.uid()
            or exists (
              select 1 from public.tenants t
              where t.id = o.tenant_id and t.owner_id = auth.uid()
            )
          )
      )
    )
  );
