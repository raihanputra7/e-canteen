-- Migration 0003: Row Level Security (RLS), Storage Buckets, and Realtime

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.platform_settings enable row level security;
alter table public.booths enable row level security;
alter table public.tenants enable row level security;
alter table public.tenant_hours enable row level security;
alter table public.menus enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.tenant_ads enable row level security;
alter table public.reviews enable row level security;
alter table public.push_subscriptions enable row level security;

-- PROFILES
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

create policy "profiles_insert_own_buyer" on public.profiles
  for insert with check (id = auth.uid() and role = 'buyer');

create policy "profiles_update_own_no_role" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.my_role()
  );

create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin());

-- PLATFORM SETTINGS
create policy "platform_settings_select_auth" on public.platform_settings
  for select to authenticated using (true);

create policy "platform_settings_admin_update" on public.platform_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- BOOTHS
create policy "booths_select_all" on public.booths
  for select to authenticated using (true);

create policy "booths_admin_all" on public.booths
  for all using (public.is_admin()) with check (public.is_admin());

-- TENANTS
create policy "tenants_select_all" on public.tenants
  for select to authenticated using (true);

create policy "tenants_owner_update" on public.tenants
  for update using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and booth_id is not distinct from (select booth_id from public.tenants where id = tenants.id)
  );

create policy "tenants_admin_all" on public.tenants
  for all using (public.is_admin()) with check (public.is_admin());

-- TENANT HOURS
create policy "tenant_hours_select_all" on public.tenant_hours
  for select to authenticated using (true);

create policy "tenant_hours_owner_or_admin" on public.tenant_hours
  for all using (
    public.is_admin()
    or exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

-- MENUS
create policy "menus_select_all" on public.menus
  for select to authenticated using (true);

create policy "menus_owner_manage" on public.menus
  for all using (
    exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

-- ORDERS (insert only via RPC create_order)
create policy "orders_select_scope" on public.orders
  for select using (
    buyer_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

create policy "orders_buyer_upload_proof" on public.orders
  for update using (buyer_id = auth.uid())
  with check (
    buyer_id = auth.uid()
    and order_status = 'pending'
    and payment_method = 'qris'
  );

create policy "orders_tenant_update" on public.orders
  for update using (
    exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

-- ORDER ITEMS
create policy "order_items_select_via_order" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.buyer_id = auth.uid()
          or public.is_admin()
          or exists (select 1 from public.tenants t where t.id = o.tenant_id and t.owner_id = auth.uid())
        )
    )
  );

-- TENANT ADS
create policy "tenant_ads_select_active_or_owner_admin" on public.tenant_ads
  for select to authenticated using (
    status = 'active'
    or public.is_admin()
    or exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

create policy "tenant_ads_owner_insert" on public.tenant_ads
  for insert with check (
    status = 'pending'
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

create policy "tenant_ads_owner_update" on public.tenant_ads
  for update using (
    exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  )
  with check (
    status in ('pending', 'paused')
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = auth.uid())
  );

create policy "tenant_ads_admin_all" on public.tenant_ads
  for all using (public.is_admin()) with check (public.is_admin());

-- REVIEWS
create policy "reviews_select_approved_or_own_or_admin" on public.reviews
  for select to authenticated using (
    status = 'approved'
    or buyer_id = auth.uid()
    or public.is_admin()
  );

create policy "reviews_buyer_insert" on public.reviews
  for insert with check (
    buyer_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.buyer_id = auth.uid()
        and o.order_status = 'completed'
    )
  );

create policy "reviews_admin_update" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());

-- PUSH SUBSCRIPTIONS
create policy "push_subscriptions_own_all" on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- REALTIME PUBLICATION
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.menus;

-- STORAGE BUCKETS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('menu-images', 'menu-images', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']),
  ('tenant-assets', 'tenant-assets', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "menu_images_public_read" on storage.objects
  for select using (bucket_id = 'menu-images');

create policy "menu_images_tenant_write" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'menu-images'
    and exists (
      select 1 from public.tenants t
      where t.id::text = (storage.foldername(name))[1]
        and t.owner_id = auth.uid()
    )
  );

create policy "tenant_assets_public_read" on storage.objects
  for select using (bucket_id = 'tenant-assets');

create policy "tenant_assets_owner_or_admin_write" on storage.objects
  for insert to authenticated with check (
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

create policy "payment_proofs_buyer_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'payment-proofs'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1]
        and o.buyer_id = auth.uid()
    )
  );

create policy "payment_proofs_authorized_read" on storage.objects
  for select to authenticated using (
    bucket_id = 'payment-proofs'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(name))[1]
          and (
            o.buyer_id = auth.uid()
            or exists (select 1 from public.tenants t where t.id = o.tenant_id and t.owner_id = auth.uid())
          )
      )
    )
  );
