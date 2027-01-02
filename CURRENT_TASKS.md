# Current tasks

Updated 2 Jan 2027 after post-launch production stabilization. Do not invent status. Unverified items stay marked.

Base: `main` `198e973`. Staging integrated: `d9895e8`.
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Post-launch stabilization | `cursor/noul-frizeo-dpa-page-types-3b88` | 178 merged; follow-up pending | Cursor | Production deploy of PR 178 failed TypeScript on `/dpa`. Migrations `20270102120000` and `20270102130000` are applied. Live Production remains `198e973` until the type fix deploys. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Leave this PR alone. WhatsApp is not commercially available. |
| Legal copy proposals | `cursor/legal-copy-proposals-3b88` | 166, base `main` | Cursor | Proposal only. Do not publish and do not change this PR. |

## Stabilization, 2 Jan 2027

- Temporary Supabase PAT `frizeo-launch-backup-20270102` was deleted. The account tokens page shows no remaining tokens. The local PAT file was removed. Production password was not reset.
- Production inventory remains 127 tenants, 890 bookings, 126 subscriptions, 127 barbers, 80 migrations, last `20270101180000`. Catalog: 120 Free `frizeo_3_v1`, 6 `legacy_v1`. Legacy plan prices remain 79 and 199. Google Calendar connected barbers: 15. Platform campaigns: 0. Templates: 33.
- Local authenticated Free, Pro and legacy flows were exercised on port 3001. Production salon login was not exercised.
- Public Production booking and availability still return slots. No client bookings were changed. No live payments or campaigns were sent.
- Vercel Production runtime errors in the last 30 minutes: none. The earlier `invalid_catalog` cluster belongs to a staging deploy. Function CPU in the last 28 minutes stayed in the same range as the launch check; booking max 1220 ms.
- Local fixes: homepage SMS caption, commercial “Noul Frizeo” copy, legacy billing price/SMS display, Assistant/Email staging labels, Marketing AI consumables link, login/signup `method="post"`. Tests: 532 pass.
- DPA `dpa-2027-01-04` names Noul Frizeo. Historical versions, including `dpa-2027-01-03`, stay unchanged. Acceptance on Production stays off.

## Next steps

1. Merge the stabilization branch after checks. Apply `20270102120000_launch_copy_noul_frizeo.sql` and `20270102130000_dpa_noul_frizeo_version.sql` on Production. Verify the Production deploy.
2. Sign in to a Production salon and verify billing, Marketing AI quotas, Assistant, Email, reviews, and legacy benefits.
3. Keep WhatsApp, new SMS, Stripe Connect, pack sales, launch campaigns, and unvalidated live integrations off.
4. Replace `SENTRY_AUTH_TOKEN` before turning source-map upload back on.
5. Do not send the launch campaigns.

## Out of scope

- Changing PR 155 or PR 166
- Opening DPA acceptance on production
- Enabling Stripe Connect, new SMS, or WhatsApp commercially
- Reactivating staging
