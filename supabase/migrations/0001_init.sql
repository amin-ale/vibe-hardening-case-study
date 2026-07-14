create extension if not exists "pgcrypto";

create table profiles (
  id uuid primary key,
  email text,
  full_name text,
  created_at timestamptz default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null,
  color text,
  created_at timestamptz default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  vendor text not null,
  amount_cents bigint not null,
  currency text not null default 'USD',
  category text,
  description text,
  spent_on date,
  status text default 'active',
  created_at timestamptz default now()
);

create table receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  expense_id uuid references expenses(id) on delete cascade,
  storage_path text not null,
  file_name text,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz default now()
);

alter table profiles enable row level security;
create policy "profiles are viewable" on profiles for select using (true);

insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do nothing;
