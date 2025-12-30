do $$
begin
  if not exists (select 1 from pg_type where typname = 'admin_role') then
    create type public.admin_role as enum ('owner','admin','moderator','support','finance','analyst','viewer');
  end if;
end$$;

create table if not exists public.admin_roles (
  email text primary key,
  role public.admin_role not null,
  created_at timestamptz default now()
);

-- Seed owner
insert into public.admin_roles (email, role)
values ('divinefavourdamilare2019@gmail.com', 'owner')
on conflict (email) do update set role = excluded.role;
