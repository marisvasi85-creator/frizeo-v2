# Current tasks

Updated 1 Jan 2027 while preparing the Frizeo 3.0 legal documents for staging review. Do not invent status. Unverified items stay marked.

Base for new staging work: `staging` `7f52b66` (PR 174).
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Authenticated staging QA | `cursor/staging-authenticated-qa` | open PR, base `staging` | Cursor | Browser QA done. Two mobile booking fixes are on the branch. Do not merge without user approval. Report: `STAGING_AUTHENTICATED_QA_REPORT.md`. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Leave this PR alone. WhatsApp is not commercially available. |
| Main public UI fixes | `cursor/main-public-ui-fixes-3b88` | 164, base `main` | Cursor | Keep open until the admin booking layout is checked in the browser. Do not merge without approval. |
| Recovered PR materials | `cursor/recover-pr-materials-3b88` | base `main` | Cursor | Unique files from PRs 46, 48, and 64. Keep those three PRs open until this recovery is reviewed. |
| Legal copy proposals | `cursor/legal-copy-proposals-3b88` | 166, base `main` | Cursor | Proposal only. Do not publish and do not change this PR. |
| Frizeo 3.0 legal documents | `cursor/frizeo-3-legal-docs-3b88` | open PR, base `staging` | Cursor | Staging texts for terms, privacy, cookies, account deletion, DPA `dpa-2027-01-01`, and cancellation/refund. Awaiting owner approval and legal validation. Do not merge and do not publish to production. |

Older open PRs toward `main` or `staging` (29, 41, 46, 48, 64, 75, 81, 87) stay open until the owner approves a close. PRs 46, 48, and 64 stay open until the recovered materials are reviewed.

## Recently finished on staging git

- PR 173: Frizeo 3.0 email launch (`27c06e1`, 31 Dec 2026). System templates and lifecycle copy follow Free / Pro 69 / extra barber 39. Legacy contractual benefits stay. SMS and WhatsApp are not presented as available on the new offer. Three launch campaigns remain drafts on staging. No email was sent or scheduled.
- PR 171: Frizeo 3.0 commercial copy (`d4dcb23`, 31 Dec 2026). Public staging pages, JSON-LD and `llms.txt` follow Free / Pro 69 / extra barber 39. Legacy benefits stay. WhatsApp remains commercially unavailable. SMS sending on the new offer is not implemented yet.
- PR 170: CURRENT_TASKS status correction (`2fd3dae`, 31 Dec 2026). Docs only.
- PR 162: closed without merge. Its only commit `8ccea46` was already an ancestor of `staging`.
- PR 169: Frizeo 2.0 integrations (`c944165`, 31 Dec 2026). Recovers PR 98, resolves PR 140, and combines PRs 141 and 142. Direct Post and live publishing stay off. TikTok migrations `20261130120000` and `20261130123000` are applied on Supabase staging only.
- PR 168: Phase 6 commercial integration (`f3b5f08`, 30 Dec 2026). Staging catalog is Free, Pro 69 lei/month, and 39 lei per extra barber.
- PR 163: staging notification safety (`bcbf082`, 29 Dec 2026). Staging and preview delivery stay limited to approved recipients.
- PR 154: Phase 6 Free and Pro billing (`5585b1e`, 30 Dec 2026). The public catalog on staging follows this integration, not the older Free / Pro / Pro+ prices.
- PR 161: staging authenticated QA merge (`fd321f0`, 28 Dec 2026).
- PR 160 / `cursor/staging-qa-readiness`: staging QA checklist and test-access notes (`b1ab797`, 27 Dec 2026). Docs only. Merged after the required checks passed.
- PR 159 / `cursor/public-release-remediation-3b88`: public UI fixes independent of Phase 6 (`93ed9ad`, 27 Dec 2026). Vercel deploy completed and `https://staging.frizeo.ro` served the remediated public pages in the smoke test.
- PR 158 / `cursor/public-release-readiness-3b88`: public release readiness audit (`4d7b081`, 27 Dec 2026). Docs only.
- PR 157 / `cursor/staging-safe-sync-a6a6`: salon-review menu placement (`d57e716`, 27 Dec 2026).
- PR 156 / `cursor/frizeo-3-workspace-collab-fd3a`: Cursor and Codex workspace docs (`85c1261`, 27 Dec 2026).
- PR 153 / `codex/frizeo-3-payments`: verified payment on staging booking confirmation (`a447675`, 20 Dec 2026)
- PR 152: Stripe Connect booking deposits
- PR 151 / `codex/frizeo-3-premium`: premium suite
- PR 150 / `feature/frizeo-3-marketplace`: professional identity and marketplace
- PR 149 / `codex/frizeo-3-consumables`: staging credit wallets
- PR 148 / `feature/frizeo-3-entitlements`: Phase 1 entitlements
- Phase 0 foundation docs (`ed14f1a`)

`docs/marketplace/IMPLEMENTATION_STATUS.md` remains the detailed status file. It was last dated 20 Dec 2026.

## Next steps

1. Keep PR 164 open until the admin booking layout is checked with a real owner session.
2. Password reset and email delivery are still unverified.
3. Legal texts and payment policy stay blocked on legal review. See the production proposal on PR 166. Do not publish those texts.
4. Leave PR 155 on its own branch. Do not publish WhatsApp packs.
5. Promote launch lots separately. Do not merge `staging` into `main` wholesale.
6. Other open review PRs stay untouched until a separate approved task.
7. SMS sending on the new offer is still unimplemented. Do not advertise it as available.

## Out of scope until approved

- Merge to `main` or of the authenticated QA PR
- Production deploy, Production Supabase, Production env, Stripe Live
- Applying remote migrations
- Publishing unvalidated legal text
- Changing PR 155 or PR 166
