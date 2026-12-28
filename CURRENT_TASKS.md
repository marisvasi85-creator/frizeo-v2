# Current tasks

Updated 28 Dec 2026 after the PR 161 merge and the staging notification guard. Do not invent status. Unverified items stay marked.

Base for new work: `staging` `fd321f024640d59ff52db1d0d14ada0ac3bbb137` (PR 161).
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Staging notification safety | `cursor/staging-notification-safety-3b88` | open PR, base `staging` | Cursor | Guard is on the branch. Inbox delivery stays blocked until a controlled Zoho QA address exists. Do not merge without user approval. |
| Phase 6 commercial | `codex/phase6-commercial` `82a2e10` | draft 154, base `staging` | Codex | Still draft. Read-only for this task. Proposed Pro 69 + extra seat 39 is not the approved public catalog. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Depends on 154. WhatsApp is not commercially available. |
| TikTok brand mark | `cursor/tiktok-brand-mark-7518` | 140, base `staging` | Cursor | Leave the branch alone. |
| TikTok staging tenant access | `cursor/tiktok-staging-tenant-access-7518` | 141, base `staging` | Cursor | Leave the branch alone. |
| TikTok refresh lease | `cursor/tiktok-token-refresh-7518` | 142, stacked on 141 | Cursor | Leave the branch alone. |
| Leftover Meta destination grant | `cursor/meta-destination-save-grant-7518` | draft 98, base `staging` | Cursor | Leave the branch alone. |

Older open PRs toward `main` or `staging` (29, 41, 46, 48, 64, 75, 81, 87) were not opened by this workspace task. Leave them alone.

## Recently finished on staging git

- PR 161 / `cursor/staging-authenticated-qa`: authenticated staging QA and mobile booking fixes (`fd321f0`, 28 Dec 2026). Merged after the required checks passed. Vercel served that commit on `https://staging.frizeo.ro`.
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

1. Staging notification safety is on `cursor/staging-notification-safety-3b88`. Password reset and inbox delivery stay unverified until a controlled Zoho QA address is available.
2. The notification-safety PR stays open until the owner reviews it. Do not merge it in this step.
3. P0 copy, legal texts, and payment policy stay blocked on catalog approval and legal review. See `COMMERCIAL_COPY_AFTER_PHASE6.md`.
4. Leave PRs 154 and 155 on their own branches. Phase 6 is not complete. Do not publish 69/39 or WhatsApp packs from the draft.
5. Other open review PRs stay untouched until a separate approved task.

## Out of scope until approved

- Merge to `main` or of the notification-safety PR
- Production deploy, Production Supabase, Production env, Stripe Live
- Applying remote migrations
- Publishing unvalidated legal text or unapproved Phase 6 prices
