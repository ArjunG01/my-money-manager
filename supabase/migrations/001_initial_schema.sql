-- My Money Manager: Initial Database Schema & RLS Policies
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  full_name text,
  currency text not null default 'INR',
  date_format text not null default 'DD/MM/YYYY',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- 2. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  icon text default 'Tag',
  color text default '#64748b',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name, type)
);

alter table public.categories enable row level security;

create policy "Users can view own categories"
  on public.categories for select
  using (auth.uid() = user_id);

create policy "Users can insert own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

create policy "Users can update own categories"
  on public.categories for update
  using (auth.uid() = user_id);

create policy "Users can delete own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- 3. ACCOUNTS / PAYMENT METHODS
create table if not exists public.accounts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  type text not null default 'bank' check (type in ('cash', 'bank', 'upi', 'debit_card', 'credit_card', 'other')),
  initial_balance numeric(12, 2) not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

alter table public.accounts enable row level security;

create policy "Users can view own accounts"
  on public.accounts for select
  using (auth.uid() = user_id);

create policy "Users can insert own accounts"
  on public.accounts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own accounts"
  on public.accounts for update
  using (auth.uid() = user_id);

create policy "Users can delete own accounts"
  on public.accounts for delete
  using (auth.uid() = user_id);

-- 4. TRANSACTIONS
create table if not exists public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  client_id uuid,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount numeric(12, 2) not null check (amount > 0),
  category_id uuid references public.categories on delete set null,
  category_name text not null,
  account_id uuid references public.accounts on delete set null,
  account_name text not null,
  to_account_id uuid references public.accounts on delete set null,
  to_account_name text,
  description text not null,
  notes text,
  date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create index if not exists idx_transactions_user_date on public.transactions (user_id, date desc);
create index if not exists idx_transactions_user_type on public.transactions (user_id, type);

alter table public.transactions enable row level security;

create policy "Users can view own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "Users can insert own transactions"
  on public.transactions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own transactions"
  on public.transactions for update
  using (auth.uid() = user_id);

create policy "Users can delete own transactions"
  on public.transactions for delete
  using (auth.uid() = user_id);

-- 5. BUDGETS
create table if not exists public.budgets (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category_id uuid references public.categories on delete cascade,
  category_name text,
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_budgets_unique_overall
  on public.budgets (user_id, month)
  where category_id is null;

create unique index if not exists idx_budgets_unique_category
  on public.budgets (user_id, month, category_id)
  where category_id is not null;

alter table public.budgets enable row level security;

create policy "Users can view own budgets"
  on public.budgets for select
  using (auth.uid() = user_id);

create policy "Users can insert own budgets"
  on public.budgets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own budgets"
  on public.budgets for update
  using (auth.uid() = user_id);

create policy "Users can delete own budgets"
  on public.budgets for delete
  using (auth.uid() = user_id);

-- 6. TRIGGER: Seed profile, default categories, and default payment methods on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- Profile
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;

  -- Default Income Categories
  insert into public.categories (user_id, name, type, icon, color, is_default) values
    (new.id, 'Salary', 'income', 'Briefcase', '#10b981', true),
    (new.id, 'Freelancing', 'income', 'Laptop', '#059669', true),
    (new.id, 'Business', 'income', 'Building2', '#14b8a6', true),
    (new.id, 'Interest', 'income', 'Percent', '#06b6d4', true),
    (new.id, 'Investment Returns', 'income', 'TrendingUp', '#3b82f6', true),
    (new.id, 'Gift', 'income', 'Gift', '#8b5cf6', true),
    (new.id, 'Other', 'income', 'PlusCircle', '#64748b', true)
  on conflict (user_id, name, type) do nothing;

  -- Default Expense Categories
  insert into public.categories (user_id, name, type, icon, color, is_default) values
    (new.id, 'Food', 'expense', 'Utensils', '#ef4444', true),
    (new.id, 'Shopping', 'expense', 'ShoppingBag', '#f97316', true),
    (new.id, 'Transportation', 'expense', 'Car', '#eab308', true),
    (new.id, 'Rent', 'expense', 'Home', '#8b5cf6', true),
    (new.id, 'Electricity', 'expense', 'Zap', '#f59e0b', true),
    (new.id, 'Mobile Recharge', 'expense', 'Smartphone', '#06b6d4', true),
    (new.id, 'Internet', 'expense', 'Wifi', '#3b82f6', true),
    (new.id, 'Education', 'expense', 'GraduationCap', '#6366f1', true),
    (new.id, 'Medical', 'expense', 'HeartPulse', '#ec4899', true),
    (new.id, 'Entertainment', 'expense', 'Film', '#a855f7', true),
    (new.id, 'Travel', 'expense', 'Plane', '#14b8a6', true),
    (new.id, 'Groceries', 'expense', 'ShoppingCart', '#84cc16', true),
    (new.id, 'Other', 'expense', 'MoreHorizontal', '#64748b', true)
  on conflict (user_id, name, type) do nothing;

  -- Default Payment Methods
  insert into public.accounts (user_id, name, type, is_default) values
    (new.id, 'Cash', 'cash', true),
    (new.id, 'Bank Account', 'bank', true),
    (new.id, 'UPI', 'upi', true),
    (new.id, 'Debit Card', 'debit_card', true),
    (new.id, 'Credit Card', 'credit_card', true)
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
