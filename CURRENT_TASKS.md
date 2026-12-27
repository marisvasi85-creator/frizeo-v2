# Current tasks

Updated 27 Dec 2026 from live GitHub reads and the staging runtime check. Do not invent status. Unverified items stay marked.

Base for new work: `staging` `d57e7164ddd79729bb09729102b04b70781674d2`.
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Public release readiness audit | `cursor/public-release-readiness-3b88` | 158, base `staging` | Cursor | Docs only. Do not merge without user approval. Browser pass on staging is recorded in `PUBLIC_RELEASE_READINESS.md`. Authenticated flows were not tested: no staging test login was available. |
| Phase 6 commercial | `codex/phase6-commercial` `82a2e10` | draft 154, base `staging` | Codex | Re-read 27 Dec 2026: still draft, mergeable clean, not merged. PR body reports Checkout blocked on Preview. Proposed Pro 69 + extra seat 39 is not the approved public catalog. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Depends on 154. Not re-opened in full this session. WhatsApp is not commercially available. |
| TikTok brand mark | `cursor/tiktok-brand-mark-7518` | 140, base `staging` | Cursor | Not re-checked this session. Leave the branch alone. |
| TikTok staging tenant access | `cursor/tiktok-staging-tenant-access-7518` | 141, base `staging` | Cursor | Not re-checked this session. Leave the branch alone. |
| TikTok refresh lease | `cursor/tiktok-token-refresh-7518` | 142, stacked on 141 | Cursor | Not re-checked this session. Leave the branch alone. |
| Leftover Meta destination grant | `cursor/meta-destination-save-grant-7518` | draft 98, base `staging` | Cursor | Not re-checked this session. Leave the branch alone. |

Older open PRs toward `main` or `staging` (29, 41, 46, 48, 64, 75, 81, 87) were not opened by this workspace task. Leave them alone.

## Recently finished on staging git

- PR 157 / `cursor/staging-safe-sync-a6a6`: salon-review menu placement (`d57e716`, 27 Dec 2026). Merged after PR 156. Vercel status on the merge commit: success.
- PR 156 / `cursor/frizeo-3-workspace-collab-fd3a`: Cursor and Codex workspace docs (`85c1261`, 27 Dec 2026).
- PR 153 / `codex/frizeo-3-payments`: verified payment on staging booking confirmation (`a447675`, 20 Dec 2026)
- PR 152: Stripe Connect booking deposits
- PR 151 / `codex/frizeo-3-premium`: premium suite
- PR 150 / `feature/frizeo-3-marketplace`: professional identity and marketplace
- PR 149 / `codex/frizeo-3-consumables`: staging credit wallets
- PR 148 / `feature/frizeo-3-entitlements`: Phase 1 entitlements
- Phase 0 foundation docs (`ed14f1a`)

Staging deploy for `d57e716` completed 27 Dec 2026 09:26 (Europe/Bucharest). `staging.frizeo.ro` served the same homepage and pricing ETags as that deployment. GitHub Actions did not run on the staging merges: the observed checks were Vercel.

`docs/marketplace/IMPLEMENTATION_STATUS.md` remains the detailed status file. It was last dated 20 Dec 2026.

## Next steps

1. Review `PUBLIC_RELEASE_READINESS.md`. Do not merge the audit PR automatically.
2. P0 before any public Frizeo 3.0 announcement: one public offer, matching terms, no client-payment promise without a legal policy, Marketing AI access stated consistently.
3. Leave PRs 154 and 155 on their own branches until those agents finish. Do not publish 69/39 or WhatsApp packs from the draft.
4. Other open review PRs stay untouched until a separate approved task.

## Out of scope until approved

- Merge to `main` or of the audit PR
- Production deploy, Production Supabase, Production env, Stripe Live
- Applying remote migrations
- Functional or redesign changes from the audit
