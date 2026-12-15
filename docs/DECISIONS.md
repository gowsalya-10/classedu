# Decisions Log

This document records architectural and technical decisions made during development.

## Entry Template

```
## [Date] - [Decision Title]

**Context**: [Brief description of the situation or problem]

**Decision**: [What was decided]

**Rationale**: [Why this decision was made]

**Alternatives Considered**: [Other options that were evaluated]
```

## Decisions

### 2026-11-22 - Day 1 Foundation Setup

**Context**: Initial project setup with Next.js, testing tools, and development environment.

**Decision**:
- Used Next.js 16 with App Router and TypeScript strict mode
- Selected Tailwind CSS v4 (latest) instead of v3
- Chose shadcn/ui with Base UI variant (default recommendation)
- Set up Vitest for unit tests and Playwright for E2E tests
- Used npm instead of pnpm (pnpm not available in environment)
- Installed dependencies with --legacy-peer-deps flag due to Babel version conflicts with shadcn registry
- Created simple SVG icon placeholder instead of PNG icons for PWA
- Implemented minimal service worker with pass-through behavior (to be enhanced later)

**Rationale**:
- Next.js 16 is the latest stable version with improved performance
- Tailwind v4 offers better performance and simpler configuration
- Base UI is shadcn's recommended default for new projects
- Vitest provides fast unit testing with Vite integration
- Playwright is reliable for cross-browser E2E testing
- Legacy peer deps flag was necessary to resolve dependency conflicts with the current shadcn setup
- SVG icons are simpler for initial setup and can be replaced with proper icons later
- Minimal service worker satisfies PWA requirements while deferring complex caching logic

**Alternatives Considered**:
- Tailwind v3: More mature but v4 is the future
- Radix UI or React Aria for shadcn: Base UI was recommended as default
- Jest instead of Vitest: Vitest is faster and better integrated with Vite
- Cypress instead of Playwright: Playwright has better cross-browser support out of the box

### 2026-11-25 - Day 2 Sign-in and Roles

**Context**: Day 2 goal is Google OAuth sign-in restricted to a college email domain, with three roles (staff, representative, student) enforced via Supabase Auth and row-level security.

**Decision**:
- Used Supabase Auth with the Google OAuth provider
- Restricted sign-in to the college email domain via two checks: (1) an `hd` hint sent to Google as a UX hint, and (2) server-side `endsWith` validation in the OAuth callback before the session is confirmed
- Used `@supabase/ssr` for session management; session cookies are refreshed on every request by the proxy at `src/proxy.ts`
- Stored roles in `class_members.role` using a PostgreSQL enum (`staff`, `representative`, `student`); all mutations go through the service-role admin client — no client-side writes are permitted (RLS denies them)
- Used an `invites` table to allow staff to pre-assign roles by email before a user's first sign-in; new users without an invite are added as `student` to the default class
- Domain validation SQL function (`validate_email_domain`) is kept as a reusable SQL helper but is not wired to a database trigger, because Supabase Auth login is not interceptable via a standard DML trigger; authoritative enforcement is in the application callback
- Proxy entry point is `src/proxy.ts` exporting `proxy` (Next.js 16 deprecates `middleware.ts` in favour of `proxy.ts`, matching `PROXY_LOCATION_REGEXP` `(?:src/)?proxy`; `src/` is used here because all application code lives in `src/`)
- Sign-in page uses `<Suspense>` around the `useSearchParams()` consumer as required by Next.js App Router

**Rationale**:
- Two-layer domain enforcement (UX hint + server validation) prevents easy bypass while keeping UX clean
- Service-role-only writes to `class_members` are the simplest way to enforce deny-by-default from the database layer
- Invite-first join means staff can prepare roles for a cohort before the first login

**Alternatives Considered**:
- Supabase email+password with custom invite flow: rejected in favour of Google OAuth to avoid password management
- Database trigger for domain validation: not feasible without superuser access and not effective against Supabase Auth's internal session issuing path

### 2026-12-15 - Restrict Sign-in to the SECE Email Domain

**Context**: The app should allow sign-in only for students and staff using college email addresses at `sece.ac.in`.

**Decision**:
- Set `sece.ac.in` as the default server-side allowed domain and Google hosted-domain hint
- Keep `ALLOWED_EMAIL_DOMAIN` and `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` configurable, with `sece.ac.in` as the fallback so a missing variable cannot allow all domains
- Set both variables in the `class-coord` Vercel Production environment

**Rationale**:
- The callback's exact domain comparison is authoritative; Google's hosted-domain parameter only guides account selection
- A code fallback avoids fail-open behavior if a deployment environment variable is missing

**Alternatives Considered**:
- Relying on Google's hosted-domain hint alone: rejected because it is not an authorization check
- Relying only on deployment environment variables: rejected because an unset server variable currently allows every domain
