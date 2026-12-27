# FoodTrack

FoodTrack is a personal food and fitness tracker. It uses Supabase email/password authentication and has a Phase 9 cloud synchronization layer for custom foods, recipes, diary entries, and workouts. Local storage remains a per-user browser cache and preserves pre-sync data until an explicit setup choice is completed.

## Requirements and setup

- Node.js 20.19+ or 22.12+ (a current LTS release is recommended)
- npm (included with Node.js)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Commands

- `npm run dev` — start the development server
- `npm test` — run the Vitest unit tests
- `npm run build` — type-check and create a production build in `dist/`
- `npm run preview` — serve the production build locally

## Food tracking

FoodTrack includes a Bengali, Indian, and common food catalog, custom foods, a live nutrition calculator, a date-based food diary, and saved recipe building. Nutrition calculations use the per-100 g values and the logged or entered portion size. Recipe nutrition per 100 g uses the final cooked weight when provided, otherwise it is marked as an estimate based on total ingredient weight.

## Workout tracking

The Workouts section supports creating, editing, deleting, and filtering activity records by period and category. Activity summaries use saved entries only: session count, total minutes and hours, unique active days, category minutes, and a seven-day summary. No exercise targets or prescriptions are generated.

Workout records use a per-user browser cache and are synchronized with the signed-in Supabase account. Diary, custom food, and recipe caches use separate storage keys. A queued change remains local until the cloud request succeeds.

## Add Food, History, and Settings

The **Add food** section searches the built-in catalog together with saved custom foods and recipes. Selecting a result opens the existing gram-based nutrition calculator and meal selector; adding a food saves it to the selected date's diary and queues it for cloud sync. The Food database page remains available for browsing and managing custom foods.

The **History** section groups saved diary entries by date and shows their saved nutrition totals. It can filter diary and workout records by today, the last 7 days, the last 30 days, or all time, plus an exact date, meal, or workout category. History is calculated from actual cached cloud records.

The **Settings** section shows the signed-in email and account creation date, provides logout, saves the preferred date format under `foodtrack.preferences.v1`, and lets you choose Light Mode or Dark Mode. Theme choice is stored locally under `foodtrack.theme.v1` so it also applies to the login screen. Body-weight units are not offered because the app does not track body weight.

## Install FoodTrack and switch themes

FoodTrack includes a web app manifest and a service worker. The service worker precaches the built application shell and static assets only; it does not cache Supabase authentication or user-data requests. Cloud data changes still require internet access, so this is not a fully offline tracker. New app versions activate and reload automatically after deployment. Saved browser data and Supabase sessions are not cleared by an app update; unsaved values held only in an open form may be lost during the automatic reload.

On Windows, open the deployed HTTPS site in a supported Chromium browser such as Edge or Chrome. When the browser offers installation, use FoodTrack's **Install** button or the browser's install icon/menu and confirm. On Android, open the HTTPS site in a supported browser such as Chrome, choose **Install app** or **Add to Home screen** from the browser menu, and confirm. Installation prompts vary by browser; FoodTrack only displays its install button when the browser provides an install prompt. iOS Safari does not expose that prompt, so use **Share → Add to Home Screen** there. For local service-worker testing, run `npm run build` and `npm run preview`, then open the localhost preview. Deployment must use HTTPS for normal installation.

Use the **Dark/Light** button in the app header or open **Settings → Appearance**. The selected theme applies immediately to the signed-in app and login/signup screens and remains selected after refresh in that browser. Light Mode is the default when no preference has been saved.

## Deploy to Vercel

1. Commit the project to a Git provider and import the repository into Vercel. Use the project root (the folder containing `package.json`) as the Root Directory and let Vercel detect Vite.
2. Set the build command to `npm run build` and the output directory to `dist` if Vercel does not detect them automatically. The included `vercel.json` rewrites SPA paths to `index.html` so page refreshes remain on the application.
3. In Vercel Project Settings → Environment Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for each environment you plan to deploy. Use only the public publishable/anon key, never a service-role or database secret. Vite embeds `VITE_` variables in browser assets.
4. Deploy a preview first. Test login/session persistence, food and workout changes, sync status, theme persistence, PWA installation, and automatic updates. To test an update, open the deployed site or installed PWA, deploy a new commit, then bring the app to the foreground; it checks on open/focus/visibility and every 15 minutes. Add the deployed URL to the Supabase Auth site's allowed redirect URLs in the Supabase Dashboard if required by your project. No Supabase settings were changed as part of this work.

The production bundle builds locally, but the first deployment is not considered verified until these live checks pass. Phase 9's `20261224000100_foodtrack_sync_fields.sql` must be manually applied once before cloud sync can work; this app does not run migrations.

Food and activity records are cached in this browser while being synchronized with the signed-in Supabase account. Date display preferences remain local to each browser.

## Supabase

### Create and configure a project

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard) and wait for its database to finish provisioning.
2. In **Project Settings → API**, copy the **Project URL** and the public client key (the current dashboard calls this a publishable key; older projects label it `anon`). These values are designed for browser use when Row Level Security is enabled.
3. Copy `.env.example` to `.env.local` and set:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-publishable-or-anon-key
   ```

4. Restart `npm run dev` after changing environment values. Vite reads environment variables when the server starts. If either value is missing, FoodTrack displays a setup screen instead of crashing.
5. Apply `supabase/migrations/20261223000100_foodtrack_foundation.sql`. You can paste the migration into the Supabase **SQL Editor** and run it, or use the Supabase CLI from the project root: `supabase db push` after linking the project. Applying the SQL creates the profile trigger, tables, indexes, grants, and RLS policies.
6. Register through FoodTrack. If email confirmation is enabled in Supabase Auth settings, follow the confirmation link before logging in.

The migration creates `profiles`, `custom_foods`, `recipes`, `diary_entries`, and `workouts`. Each user-owned row has a `user_id`; row-level security (RLS) checks `auth.uid()` for reads and writes. Profile rows are created by a database trigger when an auth user is created. Diary nutrition values are stored as snapshots and do not depend on the continued existence of a food or recipe row.

### Phase 9 synchronization setup

Phase 9 needs the additional migration `supabase/migrations/20261224000100_foodtrack_sync_fields.sql`. It adds stable per-user client IDs, deletion tombstones, recipe display fields, and diary nutrition snapshots. The app does not execute SQL. Review this additive migration and apply it once in the Supabase SQL Editor after Phase 8. Do not rerun it; it uses `ALTER TABLE` and index creation and is not designed to be run twice. It does not disable RLS or delete records.

On a browser that has unscoped local records, FoodTrack pauses before opening those records and asks whether to merge them into the signed-in account or use that account's cloud data. Merge uses `(user_id, client_id)` upserts and verifies records before marking the migration complete. A retry is safe after partial network failure. Choosing cloud records first stores a browser backup and leaves the old local keys in place. Local records are then cached under a key scoped to the signed-in user, so signing into a different account does not show the previous account's cache.

New writes are queued in browser storage and sent to Supabase. Failed requests remain queued for retry; the app shows a sync warning. It retries on reconnect/focus and checks for remote changes periodically while open. This requires internet access. This code has automated mocked coverage, but multi-device synchronization is not considered verified until the new migration is applied and you test the same account on a second device.

Phase 8 was manually verified: sign-up, login, logout, session persistence, and all five tables with RLS enabled. Phase 9 code is tested with mocked Supabase calls; applying the new migration and testing a second device remain manual steps.

#### Phase 9 live verification checklist

1. In Supabase Dashboard, open **SQL Editor**, choose **New query**, paste the complete `supabase/migrations/20261224000100_foodtrack_sync_fields.sql` file, review it, and run it once. FoodTrack does not run this SQL. Do not run it again after it succeeds.
2. In **Table Editor**, inspect `custom_foods`, `recipes`, `diary_entries`, and `workouts`. Confirm each has `client_id` and `deleted_at`; also confirm `custom_foods.default_serving_label`, `recipes.category` and `recipes.preparation`, and `diary_entries.bengali_name` and `diary_entries.nutrition_per_100g`. In **Database → Indexes**, confirm each table has its unique `(user_id, client_id)` index.
3. In the table RLS controls / policies view, confirm RLS is enabled on all four tables and existing policies restrict rows to the authenticated owner (`auth.uid() = user_id`). The Phase 9 migration adds columns and indexes; it does not disable RLS or replace policies.
4. To test migration, use a browser that has pre-sync local records, sign in, and choose **Merge local records into this account**. Confirm the records appear in FoodTrack and remain after refresh. Repeat a refresh or retry after interrupting connectivity; the same IDs should not create duplicates. On a fresh browser, choose cloud records and verify the local backup is retained.
5. For each of custom foods, recipes, diary entries, and workouts, create a record, edit it, refresh and confirm the edit, then delete it and refresh again. Recipes should retain ingredient quantities; diary entries should retain their date, meal, quantity, and nutrition snapshot.
6. Sign in to the same account on a second device and verify the created records appear. Edit or delete one on that device, then return to the first device and use refresh/focus or wait for the next sync check. Confirm the change arrives and a deleted record does not return.
7. Test account separation with two accounts: sign out on the same browser, sign in to the other account, and confirm the first account's cached records are not shown. Never choose to merge data unless those local records are intended for that signed-in account.
8. To test a failed request, disconnect the network, make a change, and confirm the screen says it is pending/offline and the local change remains after refresh. Reconnect and use **Retry sync** or wait for automatic retry; verify the change appears before treating it as synced.

Until these checks pass, especially the same-account two-device check, treat multi-device synchronization as unverified.

Never put a service-role/secret key or database password in `.env.local`, frontend code, or any `VITE_` variable. Vite embeds `VITE_` values into client-side code. Use only the public client key with RLS enabled. Keep `.env.local` private; `.gitignore` excludes it.

## Structure

```text
src/
  components/AuthGate.tsx       # Session loading, login/register UI, protected app gate
  components/food/              # Search, filters, food cards, calculator, custom food form
  data/foods.ts                 # Initial Bengali, Indian, and common food catalog
  pages/                        # Dashboard, food database, diary, My Foods, recipes, workouts
  services/authService.ts       # Supabase email/password operations and validation
  services/supabaseClient.ts    # Optional client configured from Vite environment
  services/sync/                # Per-user cache scope, cloud mappings, migration, and retry queue
  services/preferencesService.ts # Persistent display preferences and date formatting
  services/database/            # User-scoped cloud CRUD foundations and validation
  services/                      # Existing local food, diary, recipe, and workout services
  types/                         # Food, diary, recipe, and workout TypeScript models
  App.tsx                        # Existing responsive shell and data-backed dashboard
  styles.css                     # Tailwind v4 import and responsive design styles
supabase/migrations/             # PostgreSQL schema, indexes, trigger, and RLS policies
```

## Public community feed

The community feed has a public read-only page at `/community` and an authenticated submission/report flow inside FoodTrack. Posts are plain text; external links are limited to HTTP and HTTPS. Public queries return only post content and the contributor's chosen public display name. They do not return account email addresses or user UUIDs.

Before using the feed, apply `supabase/migrations/20261227000100_foodtrack_community.sql` once in the Supabase Dashboard **SQL Editor**. It grants anonymous SELECT only on public post fields and installs the anonymous/authenticated read policy. No additional SQL migration is needed for the public visibility fix; the prior issue was the frontend skipping its public fetch while signed out. FoodTrack does not execute SQL automatically.

### Configure the community administrator

1. In Supabase Dashboard, open **Authentication → Users** and copy the UUID for your account.
2. Open **SQL Editor → New query**. Replace `YOUR-AUTH-USER-UUID` below with that UUID and run the statement:

   ```sql
   insert into public.community_admins (user_id)
   values ('YOUR-AUTH-USER-UUID'::uuid)
   on conflict (user_id) do nothing;
   ```

Only one administrator row is allowed. Only the SQL Editor/database owner can change this allowlist; the browser has no insert, update, delete, or select permission on it. To replace the administrator, delete the existing row and insert your account's UUID. To remove it, run `delete from public.community_admins where user_id = 'YOUR-AUTH-USER-UUID'::uuid;` in SQL Editor.

### Verify community RLS manually

The migration grants anonymous and authenticated users post reads; authenticated users may insert posts and reports as their own session; only allowlisted administrators may read reports or delete posts. There are no post update or report delete privileges. A trigger overwrites the submitted user ID with `auth.uid()`, limits each account to five posts in ten minutes, and a unique constraint permits only one report per user/post pair.

After applying the migration and configuring your account, verify the live project with two accounts: confirm signed-out `/community` can read posts; a regular account can submit/report but cannot delete or read report rows; the administrator can view reports and delete a post. These live RLS checks have not been run by the local automated tests, so do not treat administrator security as verified until those checks pass. Never add a service-role key to the frontend or `.env.local`.
