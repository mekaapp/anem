-- 1. Enable UUID extension for generating unique IDs
create extension if not exists "uuid-ossp";

-- 2. Create the Users table
create table public.users (
  id uuid primary key default uuid_generate_v4(),
  nin text not null,
  anem_id text not null,
  phone text,
  last_renewal_at timestamptz,
  subscription_end_at timestamptz,
  account_status text check (account_status in ('pending', 'active', 'expired')) default 'pending',
  last_renewal_pdf_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  -- Ensure one record per NIN+ANEM_ID pair
  unique (nin, anem_id)
);

-- 3. Create the Activities table
create table public.activities (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade,
  type text check (type in ('login', 'renewal', 'change_phone')),
  status text check (status in ('success', 'failed', 'pending')),
  message text,
  created_at timestamptz default now()
);

-- 4. Create Indexes for faster queries
create index idx_users_nin_anem on public.users(nin, anem_id);
create index idx_activities_user_id on public.activities(user_id);

-- 5. (Optional) Disable Row Level Security (RLS) for this prototype
-- Since we are handling "Auth" manually via NIN/ANEM check in the app logic,
-- we need the API to be able to read/write without standard JWT policies initially.
-- WARNING: In a real production app with sensitive data, you would implement RLS policies.
alter table public.users enable row level security;
alter table public.activities enable row level security;

-- Allow public access (for prototype simplicity, assuming you use the anon key)
-- If you want to lock this down later, you would create policies restricting access.
create policy "Allow public access to users" on public.users for all using (true);
create policy "Allow public access to activities" on public.activities for all using (true);
