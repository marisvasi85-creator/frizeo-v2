# Current tasks

Updated 2 Jan 2027 after post-launch production stabilization. Do not invent status. Unverified items stay marked.

Base: `main` `c07a704`. Staging integrated: `d9895e8`.
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Post-launch stabilization | `cursor/noul-frizeo-dpa-page-types-3b88` | 178 and 179 merged | Cursor | Production deploy `c07a704` is READY. Production salon login remains unverified. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Leave this PR alone. WhatsApp is not commercially available. |
| Legal copy proposals | `cursor/legal-copy-proposals-3b88` | 166, base `main` | Cursor | Proposal only. Do not publish and do not change this PR. |

## Stabilization, 2 Jan 2027

- Temporary Supabase PAT `frizeo-launch-backup-20270102` was deleted. The account tokens page shows no remaining tokens. The local PAT file was removed. Production password was not reset.
- Production migrations applied: `20270102120000_launch_copy_noul_frizeo`, `20270102130000_dpa_noul_frizeo_version`. History is 82 migrations, last `20270102130000`. Launch segment is `Lansare Noul Frizeo · Free activi`. Platform campaigns remain 0.
- PR 178 merged, then Production build failed on `/dpa` TypeScript. Live traffic stayed on `198e973` until PR 179. PR 179 merged. Production deployment `dpl_2x4Do68miRFn35Fs7PC2QeXLzwSr` is READY on `www.frizeo.ro`.
- Production `/dpa` serves `dpa-2027-01-04` with hash `377abeff45e48695ec241bb2a4276d163f31cff074e4ce93809ea2a45f991032`. Historical `/dpa/v/dpa-2027-01-03` keeps hash `45567a6364ccd3d7d9bd21433e1cf3676c1a160e77de6fcc9d38e1f1f3e47247`. DPA acceptance on Production stays off.
- Production homepage shows the email reminder caption. `/terms`, `/privacy` and `/dpa` use Noul Frizeo. `/login` uses `method="post"`. `/pricing` still shows Free and 69.
- Vercel Production runtime errors in the last hour: none. Staging was not reactivated. No campaigns were sent. Stripe Live was not modified.
- Local authenticated Free, Pro and legacy flows were exercised on port 3001. Production salon login was not exercised.
- Tests: 532 pass on the stabilization commit. Follow-up: `tsc`, DPA tests, and local `npm run build` passed.

## Next steps

1. Sign in to a Production salon and verify billing, Marketing AI quotas, Assistant, Email, reviews, and legacy benefits.
2. Keep WhatsApp, new SMS, Stripe Connect, pack sales, launch campaigns, and unvalidated live integrations off.
3. Replace `SENTRY_AUTH_TOKEN` before turning source-map upload back on.
4. Do not send the launch campaigns.

## Out of scope

- Changing PR 155 or PR 166
- Opening DPA acceptance on production
- Enabling Stripe Connect, new SMS, or WhatsApp commercially
- Reactivating staging
