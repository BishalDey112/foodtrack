-- Additive Phase 9 sync fields. Apply once in Supabase SQL Editor after
-- reviewing this file. This migration does not remove or rewrite user data.

alter table public.custom_foods
  add column client_id text,
  add column deleted_at timestamptz,
  add column default_serving_label text not null default 'Serving';
alter table public.custom_foods
  alter column calories type numeric(18,8), alter column protein type numeric(18,8),
  alter column carbohydrates type numeric(18,8), alter column fat type numeric(18,8),
  alter column default_serving type numeric(12,4);
update public.custom_foods set default_serving_label = default_serving::text || ' g serving';
update public.custom_foods set client_id = 'custom-' || id::text where client_id is null;
alter table public.custom_foods alter column client_id set not null;
alter table public.custom_foods alter column client_id set default ('cloud-' || gen_random_uuid()::text);
create unique index custom_foods_user_client_id_uidx on public.custom_foods (user_id, client_id);

alter table public.recipes
  add column client_id text,
  add column deleted_at timestamptz,
  add column category text not null default 'Bengali',
  add column preparation text not null default '';
alter table public.recipes
  alter column calories type numeric(18,8), alter column protein type numeric(18,8),
  alter column carbohydrates type numeric(18,8), alter column fat type numeric(18,8),
  alter column final_cooked_weight type numeric(12,4), alter column serving_weight type numeric(12,4);
update public.recipes set client_id = 'recipe-' || id::text where client_id is null;
alter table public.recipes alter column client_id set not null;
alter table public.recipes alter column client_id set default ('cloud-' || gen_random_uuid()::text);
create unique index recipes_user_client_id_uidx on public.recipes (user_id, client_id);

alter table public.diary_entries
  add column client_id text,
  add column deleted_at timestamptz,
  add column bengali_name text,
  add column nutrition_per_100g jsonb;
alter table public.diary_entries
  alter column food_id type text using food_id::text,
  alter column quantity_grams type numeric(12,4), alter column calories type numeric(18,8),
  alter column protein type numeric(18,8), alter column carbohydrates type numeric(18,8),
  alter column fat type numeric(18,8);
update public.diary_entries
set client_id = 'entry-' || id::text,
    nutrition_per_100g = jsonb_build_object(
      'caloriesKcal', calories * 100 / quantity_grams,
      'proteinG', protein * 100 / quantity_grams,
      'carbohydratesG', carbohydrates * 100 / quantity_grams,
      'fatG', fat * 100 / quantity_grams
    )
where client_id is null or nutrition_per_100g is null;
alter table public.diary_entries alter column client_id set not null;
alter table public.diary_entries alter column client_id set default ('cloud-' || gen_random_uuid()::text);
alter table public.diary_entries alter column nutrition_per_100g set not null;
create unique index diary_entries_user_client_id_uidx on public.diary_entries (user_id, client_id);

alter table public.workouts
  add column client_id text,
  add column deleted_at timestamptz;
alter table public.workouts alter column duration_minutes type numeric(12,4);
update public.workouts set client_id = 'workout-' || id::text where client_id is null;
alter table public.workouts alter column client_id set not null;
alter table public.workouts alter column client_id set default ('cloud-' || gen_random_uuid()::text);
create unique index workouts_user_client_id_uidx on public.workouts (user_id, client_id);

create index custom_foods_user_deleted_idx on public.custom_foods (user_id, deleted_at);
create index recipes_user_deleted_idx on public.recipes (user_id, deleted_at);
create index diary_entries_user_deleted_idx on public.diary_entries (user_id, deleted_at);
create index workouts_user_deleted_idx on public.workouts (user_id, deleted_at);
