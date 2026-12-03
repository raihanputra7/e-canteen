-- Migration 0004: Fix recursive profiles RLS policy & allow self-insert for buyer profile

drop policy if exists "profiles_update_own_no_role" on public.profiles;
create policy "profiles_update_own_no_role" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.my_role()
  );

drop policy if exists "profiles_insert_own_buyer" on public.profiles;
create policy "profiles_insert_own_buyer" on public.profiles
  for insert with check (id = auth.uid() and role = 'buyer');
