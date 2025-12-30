create table if not exists public.promo_usages (
    id uuid primary key default gen_random_uuid(),
    promo_code text references public.promos(code) on delete cascade not null,
    user_id uuid references public.users(id) not null,
    used_at timestamptz default now()
);

alter table public.promo_usages enable row level security;

create policy "Users can view own promo usages" on public.promo_usages
    for select using (auth.uid() = user_id);
