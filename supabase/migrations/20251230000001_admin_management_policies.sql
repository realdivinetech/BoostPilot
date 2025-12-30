-- Enable RLS for providers
alter table public.providers enable row level security;

-- Admin policies for services
create policy "Admins can manage services"
  on public.services
  for all
  using (
    exists (
      select 1 from public.admin_roles
      where email = auth.jwt() ->> 'email'
    )
  );

-- Admin policies for providers
create policy "Admins can manage providers"
  on public.providers
  for all
  using (
    exists (
      select 1 from public.admin_roles
      where email = auth.jwt() ->> 'email'
    )
  );

-- Also add policies for promos since they were missing write access
create policy "Admins can manage promos"
  on public.promos
  for all
  using (
    exists (
      select 1 from public.admin_roles
      where email = auth.jwt() ->> 'email'
    )
  );
