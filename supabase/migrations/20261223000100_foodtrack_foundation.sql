-- FoodTrack Phase 8 schema. Apply in Supabase SQL Editor or with Supabase CLI.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.custom_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  bengali_name text,
  aliases text[] not null default '{}',
  category text not null check (length(trim(category)) > 0),
  preparation text not null default '',
  calories numeric(10,2) not null check (calories >= 0),
  protein numeric(10,2) not null check (protein >= 0),
  carbohydrates numeric(10,2) not null check (carbohydrates >= 0),
  fat numeric(10,2) not null check (fat >= 0),
  default_serving numeric(10,2) not null check (default_serving > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  bengali_name text,
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  final_cooked_weight numeric(10,2) check (final_cooked_weight is null or final_cooked_weight > 0),
  serving_count numeric(10,2) not null default 1 check (serving_count > 0),
  serving_weight numeric(10,2) check (serving_weight is null or serving_weight > 0),
  calories numeric(10,2) not null check (calories >= 0),
  protein numeric(10,2) not null check (protein >= 0),
  carbohydrates numeric(10,2) not null check (carbohydrates >= 0),
  fat numeric(10,2) not null check (fat >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Nutrients are snapshots, so later deletion/editing of a source food cannot
-- change what was recorded in the diary. food_id is intentionally not an FK.
create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid,
  food_name text not null check (length(trim(food_name)) > 0),
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Other')),
  quantity_grams numeric(10,2) not null check (quantity_grams > 0),
  calories numeric(10,2) not null check (calories >= 0),
  protein numeric(10,2) not null check (protein >= 0),
  carbohydrates numeric(10,2) not null check (carbohydrates >= 0),
  fat numeric(10,2) not null check (fat >= 0),
  entry_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null check (length(trim(category)) > 0),
  duration_minutes numeric(8,2) not null check (duration_minutes > 0),
  workout_date date not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index custom_foods_user_name_idx on public.custom_foods (user_id, name);
create index recipes_user_name_idx on public.recipes (user_id, name);
create index diary_entries_user_date_idx on public.diary_entries (user_id, entry_date desc);
create index workouts_user_date_idx on public.workouts (user_id, workout_date desc);
create index workouts_user_category_idx on public.workouts (user_id, category);

alter table public.profiles enable row level security;
alter table public.custom_foods enable row level security;
alter table public.recipes enable row level security;
alter table public.diary_entries enable row level security;
alter table public.workouts enable row level security;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.custom_foods, public.recipes, public.diary_entries, public.workouts to authenticated;

create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Users read own custom foods" on public.custom_foods for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own custom foods" on public.custom_foods for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own custom foods" on public.custom_foods for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own custom foods" on public.custom_foods for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own recipes" on public.recipes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own recipes" on public.recipes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own recipes" on public.recipes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own recipes" on public.recipes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own diary entries" on public.diary_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own diary entries" on public.diary_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own diary entries" on public.diary_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own diary entries" on public.diary_entries for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own workouts" on public.workouts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own workouts" on public.workouts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own workouts" on public.workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own workouts" on public.workouts for delete to authenticated using ((select auth.uid()) = user_id);
