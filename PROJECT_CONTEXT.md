# Frizeo — project context

Short session file. Do not treat this as a full audit. Detail lives in the linked docs.
Last git check: 29 Dec 2026, from `origin/staging` `fd321f0` and `origin/main` `89b1344`.
Items not re-checked on live deploys, databases, or dashboards are marked **unverified**.

## Purpose

Frizeo is a multi-tenant booking product for salons. Frizeo 3.0 moves the salon (`tenant_id`) toward unlimited free booking, entitlements, separate consumable balances, marketplace identity, premium tools, and later client payments.

`main` is Production code. `staging` is the integration laboratory. Work stays off Production unless the user later approves that step.

## Stack

Demonstrated from `package.json` and the staging tree:

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS
- Supabase: PostgreSQL, Auth, Storage, `@supabase/ssr`
- Stripe for subscriptions; Connect deposits exist on staging as a separate module
- Email via Nodemailer/Resend; Google Calendar; SMS; Sentry; OpenAI/Gemini; QR

Repo layout: `app/`, `lib/`, `supabase/migrations/`, `tests/`, `docs/`.

## Architecture

Demonstrated from the 12 Dec 2026 audit of `main` `89b1344` and later staging files:

- The salon/tenant is the billing and data boundary.
- Tenant-scoped rows use `tenant_id`, RLS, and server checks (`getAdminSession()`, `requireTenantAccess()`).
- Privileged writes go through Next.js route handlers and `service_role` on the server.
- Entitlements decide access; ledgers/quotas decide consumption.
- Stripe Billing, consumable top-ups, and Stripe Connect client payments stay separate.

The 12 Dec audit describes the pre-Phase-3 barber model. Staging later added marketplace identity files. Re-read those modules before changing them.

## Environments

| Environment | Git tip checked 27 Dec 2026 | Runtime |
|---|---|---|
| Production code | `origin/main` `89b1344` | `www.frizeo.ro` deployment `dpl_HkX3YbQTB8srQtnjQpZEhrZKRZz8` |
| Staging code | `origin/staging` `fd321f0` (PR 161, 28 Dec 2026) | `staging.frizeo.ro` deployment `dpl_2xJJp941cUx3uxgcax6JUVQYsqDy`, Supabase Staging `fanxxytfuhnakfdzwssd` |
| Databases | Production `shsompeyazrvswnjmlmw`. Staging `fanxxytfuhnakfdzwssd`. Preview `NEXT_PUBLIC_SUPABASE_URL` points at Staging. | Production has the review and account-deletion tables. Staging-only Frizeo 3 migrations start at `20261005071701`. Backups were not restore-tested. |
| Stripe | Live billing webhook points at `https://www.frizeo.ro/api/billing/webhook`. Staging Test Mode billing and Connect webhooks are enabled on the sandbox account. | The older Test Mode billing webhook on the main account is disabled. Do not change Live. |

`main` and `staging` have diverged. Do not merge them wholesale. Promote launch lots separately. See the 29 Dec 2026 section in `PUBLIC_RELEASE_READINESS.md`.

Public URLs named in repo docs: `https://www.frizeo.ro`, `https://staging.frizeo.ro`. Setup names: `.env.example`, `docs/SETUP_COMPLET.md`, `docs/BETA.md`.

## Implemented modules on staging git

Presence of code and migration files on `d57e716`. Applied-on-database and live QA are **unverified** here unless a later task checks them. The 27 Dec public-page audit is in `PUBLIC_RELEASE_READINESS.md`.

- Core booking, hold, notifications, billing, account deletion, Google Calendar, salon/barber reviews
- Frizeo 2.0 integration foundation for Meta, TikTok, Google Business (protected project)
- Frizeo 3.0 Phase 1 entitlements, Phase 2 consumables, Phase 3 marketplace, Phase 4 premium suite, Phase 5 Connect deposits — merge commits and migration files `20261219*` / `20261220*` are on staging
- WhatsApp on staging git is still a foundation; Phase 6 commercial and WhatsApp pilot live on open draft PRs, not on `staging`

`docs/marketplace/IMPLEMENTATION_STATUS.md` is dated 20 Dec 2026 and still contains an older Phase 1 matrix in section 6. Prefer the phase sections at the top of that file, then re-verify.

## Current stage

- Staging git includes Frizeo 3.0 through Phase 5.
- Phase 6 is open as draft PRs 154 and 155. Do not edit those branches.
- TikTok review PRs 140, 141, 142 remain open. Do not edit those branches.
- Staging git includes PR 156 workspace docs and PR 157 salon-review menu placement.
- Public Frizeo 3.0 pages on staging still mix the new pricing catalog with legacy marketing and legal copy. See `PUBLIC_RELEASE_READINESS.md`.
- PR 158 added `PUBLIC_RELEASE_READINESS.md`.
- PR 159 merged the public UI fixes that do not depend on Phase 6.
- Public copy updates that depend on Phase 6 are proposed in `COMMERCIAL_COPY_AFTER_PHASE6.md` and are not published.
- Staging QA status is in `STAGING_QA_AND_RELEASE_CHECKLIST.md`. Authenticated results are in `STAGING_AUTHENTICATED_QA_REPORT.md`. Core booking, barber access, and salon isolation passed on staging. Password reset and email delivery remain unverified.

## Read next

Start with `CURRENT_TASKS.md`. Open a detailed doc only when the task needs it.

- Rules: `AGENTS.md`
- Product direction: `docs/marketplace/MASTER_PLAN.md`
- Decisions: `docs/marketplace/DECISIONS_LOG.md`
- Roadmap: `docs/marketplace/IMPLEMENTATION_ROADMAP.md`
- Status: `docs/marketplace/IMPLEMENTATION_STATUS.md`
- Public launch audit: `PUBLIC_RELEASE_READINESS.md`
- Commercial copy after Phase 6: `COMMERCIAL_COPY_AFTER_PHASE6.md`
- Staging QA and release: `STAGING_QA_AND_RELEASE_CHECKLIST.md`
- Authenticated staging QA: `STAGING_AUTHENTICATED_QA_REPORT.md`
- Existing product audit: `docs/marketplace/FRIZEO_CURRENT_STATE_AUDIT.md`
- Pricing/credits audit: `docs/marketplace/FRIZEO_PRICING_AND_CREDITS_AUDIT.md`
- Payments: `docs/marketplace/PAYMENTS_AND_DEPOSITS.md`, `docs/marketplace/STRIPE_CONNECT.md`
- Integrations: `docs/FRIZEO_V2_INTEGRATION_FOUNDATION.md` and the Meta/TikTok/Google docs under `docs/`
