-- Migration 0007: Fix tenants_owner_update RLS subquery bug ("more than one row returned by a subquery used as an expression")
-- and allow owners to update their uploaded images in menu-images / tenant-assets buckets.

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

drop policy if exists "menu_images_tenant_update" on storage.objects;
create policy "menu_images_tenant_update" on storage.objects
  for update to authenticated using (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(name))[1]
        and t.owner_id = auth.uid()
    )
  );

drop policy if exists "tenant_assets_owner_or_admin_update" on storage.objects;
create policy "tenant_assets_owner_or_admin_update" on storage.objects
  for update to authenticated using (
    bucket_id = 'tenant-assets'
    and (
      public.is_admin()
      or exists (
        select 1 from public.tenants t
        where t.id::text = (storage.foldername(name))[1]
          and t.owner_id = auth.uid()
      )
    )
  );
