# Progress Log

This document tracks daily progress through the 13-day build plan.

## Day 1 - Foundation (2026-11-22)

**Completed:**
- Scaffolded Next.js 16 with TypeScript strict mode and App Router
- Set up Tailwind CSS v4 and shadcn/ui (Base UI variant)
- Configured ESLint, Prettier, Vitest for unit tests, and Playwright for E2E tests
- Added npm scripts: dev, build, lint, typecheck, test, test:e2e
- Built mobile-first app shell with bottom navigation on phones and sidebar on desktop
- Created placeholder pages: Home, Announcements, Resources, Calendar, Messages, Settings
- Added PWA basics: web app manifest, SVG icon placeholder, and minimal service worker registration
- Created .env.example with all expected environment variables (no real values)
- Ensured .env files are git-ignored
- Added GitHub Actions CI workflow that runs lint, typecheck, unit tests, and build
- Created project documentation: AGENTS.md, docs/PROJECT_BRIEF.md, docs/DECISIONS.md, docs/PROGRESS.md, and updated README

**Next:**
- Day 2: Sign-in and roles

## Day 2 - Sign-in and Roles (2026-11-25)

**Completed:**
- Added `@supabase/ssr` and `@supabase/supabase-js` dependencies; added `tsx` for the seed script
- Created four Supabase client helpers: browser (`client.ts`), server-component (`server.ts`), admin/service-role (`admin.ts`), and middleware (`route-handler.ts`)
- Implemented Google OAuth sign-in page (`src/app/auth/sign-in/`) with college-email domain hint
- Implemented OAuth callback route (`src/app/auth/callback/route.ts`) with exact server-side email domain validation, validated same-origin `next` redirects, invite-based role assignment, and default-class student fallback
- Implemented sign-out POST route (`src/app/auth/sign-out/route.ts`)
- Added proxy at `src/proxy.ts` (Next.js 16 `PROXY_LOCATION_REGEXP` `(?:src/)?proxy`) to refresh Supabase sessions and redirect signed-out visitors away from protected routes while keeping `/auth/*` public
- Created `src/lib/auth.ts` with exact-match `isAllowedEmailDomain()`, `getDomainFromEmail()`, and `getSafeRedirectPath()` helpers
- Created `src/lib/membership.ts` with `Role` type, `Membership` interface, `getCurrentMembership()`, and `isStaff/isRepresentative/isStudent()` predicates
- Created `src/lib/guards.ts` with `requireAuth()` and `requireStaff()` server guards and enforced them across protected pages (`/`, `/announcements`, `/resources`, `/calendar`, `/messages`, `/settings`, and staff-only `/admin`)
- Updated `src/app/layout.tsx` to fetch the current membership and pass the role to `<Navigation>`
- Updated `src/app/page.tsx` to enforce `requireAuth()` and display email and role
- Updated `src/components/Navigation.tsx` to filter nav items by role and add sign-in/sign-out controls
- Added staff-only admin stub at `src/app/admin/page.tsx` protected by `requireStaff()`
- Created five database migrations: profiles, classes, class_members (role enum + RLS), invites, and a domain-validation SQL helper
- Added `supabase/seed.sql` and `scripts/seed.ts` for development seeding
- Aligned `.env.example` and Supabase helpers (`client.ts`, `server.ts`, `route-handler.ts`, `admin.ts`, `scripts/seed.ts`) to use `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` (plus `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`)
- Wrapped `useSearchParams()` caller on the sign-in page in a `<Suspense>` boundary (Next.js App Router requirement)
- Updated `e2e/smoke.spec.ts` to cover the unauthenticated redirect to sign-in and the sign-in page UI
- Added unit tests: `src/test/auth.test.ts`, `src/test/callback.test.ts`, `src/test/guards.test.ts`, `src/test/membership.test.ts`, `src/test/route-handler.test.ts`

**Next:**
- Day 3: Database and access rules

## Day 2 Follow-up - College Email Domain (2026-12-15)

**Completed:**
- Restricted Google sign-in to the exact `sece.ac.in` email domain, with a safe server-side default if deployment configuration is missing
- Set the college domain hint for Google sign-in and configured the `class-coord` Vercel Production environment variables
- Added domain allowlist tests for valid SECE addresses, unrelated domains, and subdomains

## Day 3 - Content Schema and Database Permissions (2026-12-15)

**Completed:**
- Added announcement categories, announcements, announcement version snapshots, suggestions, and audit log tables with enums, indexes, and seeded categories
- Added non-recursive, security-definer class membership and role helper functions
- Enabled RLS on all new tables, revoked broad table privileges, and added class- and role-scoped policies
- Restricted announcement updates and suggestion review to column-level grants to protect ownership and submitted content
- Added trigger-based announcement history and publish/edit/archive audit records
- Added a role-based local Supabase permission suite and configured CI to migrate/seed a fresh database before running it
- Fixed development seed membership inserts to skip auth users that do not exist
- Ran lint (passed with four existing warnings), TypeScript typecheck, 35 unit tests, and the production webpack build successfully

**Verification limitation:**
- Docker Desktop was not running in this environment, so the live Supabase migration and permission suite could not be executed locally. CI is configured to run both against a fresh local Supabase stack.

**Next:**
- Day 4: Build the announcement experience on top of the tested database policies
