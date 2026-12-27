-- Public community posts and reports. This migration is additive and does not
-- change any existing FoodTrack table or policy.
create table public.community_admins (
  singleton boolean primary key not null default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.community_admins enable row level security;
revoke all on public.community_admins from anon, authenticated;

create or replace function public.is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.community_admins
    where user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_community_admin() from public, anon;
grant execute on function public.is_community_admin() to authenticated;

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  contributor_name text not null check (length(trim(contributor_name)) between 1 and 80 and position('@' in contributor_name) = 0),
  headline text not null check (length(trim(headline)) between 1 and 100 and headline !~* '[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}'),
  description text not null check (length(trim(description)) between 1 and 500 and description !~* '[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}'),
  category text not null check (category in ('Fitness', 'Gym', 'Food', 'Nutrition', 'Workout', 'General')),
  external_url text check (external_url is null or (length(external_url) <= 2048 and external_url ~* '^https?://[^[:space:]]+$' and external_url !~* '[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}')),
  created_at timestamptz not null default now()
);

create index community_posts_created_at_idx on public.community_posts (created_at desc);
create index community_posts_category_created_at_idx on public.community_posts (category, created_at desc);

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null default 'Inappropriate content' check (length(trim(reason)) between 1 and 300),
  created_at timestamptz not null default now(),
  constraint community_reports_one_per_user unique (post_id, reporter_user_id)
);

create index community_reports_post_created_at_idx on public.community_reports (post_id, created_at desc);
create index community_reports_created_at_idx on public.community_reports (created_at desc);

create or replace function public.prepare_community_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before sharing a community post.' using errcode = '42501';
  end if;
  -- Attribution always comes from the verified Supabase JWT, never the request body.
  new.user_id := (select auth.uid());
  new.created_at := now();
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select count(*) into recent_count
  from public.community_posts p
  where p.user_id = new.user_id and p.created_at > now() - interval '10 minutes';
  if recent_count >= 5 then
    raise exception 'Please wait before sharing another post.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.prepare_community_post() from public, anon, authenticated;
create trigger prepare_community_post_before_insert
  before insert on public.community_posts
  for each row execute function public.prepare_community_post();

create or replace function public.prepare_community_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before reporting a community post.' using errcode = '42501';
  end if;
  new.reporter_user_id := (select auth.uid());
  return new;
end;
$$;
revoke all on function public.prepare_community_report() from public, anon, authenticated;
create trigger prepare_community_report_before_insert
  before insert on public.community_reports
  for each row execute function public.prepare_community_report();

alter table public.community_posts enable row level security;
alter table public.community_reports enable row level security;

revoke all on public.community_posts, public.community_reports from anon, authenticated;
grant select (id, contributor_name, headline, description, category, external_url, created_at) on public.community_posts to anon, authenticated;
grant insert (contributor_name, headline, description, category, external_url), delete on public.community_posts to authenticated;
grant insert (post_id, reason), select on public.community_reports to authenticated;

create policy "Anyone can read community posts"
  on public.community_posts for select to anon, authenticated using (true);
create policy "Authenticated users can submit community posts"
  on public.community_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Only community admins can delete posts"
  on public.community_posts for delete to authenticated
  using ((select public.is_community_admin()));

create policy "Authenticated users can report posts as themselves"
  on public.community_reports for insert to authenticated
  with check ((select auth.uid()) = reporter_user_id);
create policy "Only community admins can read reports"
  on public.community_reports for select to authenticated
  using ((select public.is_community_admin()));
