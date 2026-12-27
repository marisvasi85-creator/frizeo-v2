# Current tasks

Updated 27 Dec 2026 from live GitHub reads. Do not invent status. Unverified items stay marked.

Base for new work: `staging` `a44767544f1bd812ed9a245ca2dbd0f3bb67cc52`.
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Workspace setup for Cursor and Codex | `cursor/frizeo-3-workspace-collab-fd3a` | this PR, against `staging` | Cursor | Review the PR. No merge or deploy. |
| Phase 6 commercial | `codex/phase6-commercial` `82a2e10` | draft 154, base `staging` | Codex | Draft. PR body reports Checkout blocked on Preview because Stripe test vars are limited to staging. Independent re-check **unverified**. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` `d9c455c` | draft 155, base `codex/phase6-commercial` | Codex | Depends on 154. Real Meta signup, WABA, template, send, webhook **not demonstrated** in the PR body. |
| TikTok brand mark | `cursor/tiktok-brand-mark-7518` `1dd9194` | 140, base `staging` | Cursor | User review. GitHub `mergeable_state=clean`. Runtime on current staging **unverified**. Recorded PR base is still `b20d3b4`. |
| TikTok staging tenant access | `cursor/tiktok-staging-tenant-access-7518` `d515733` | 141, base `staging` | Cursor | User review. GitHub `mergeable_state=clean`. Merge order with 142 still needs user approval. |
| TikTok refresh lease | `cursor/tiktok-token-refresh-7518` `f38e27c` | 142, stacked on 141 | Cursor | Merge into staging only after 141, then retarget. Runtime **unverified**. |
| Leftover Meta destination grant | `cursor/meta-destination-save-grant-7518` `c132c4a` | draft 98, base `staging` | Cursor | User decision. GitHub `mergeable_state=unstable`. Whether grant `20261011085308` is already on current staging git/DB is **unverified**. |

Older open PRs toward `main` or `staging` (29, 41, 46, 48, 64, 75, 81, 87) were not opened by this workspace task. Leave them alone.

## Recently finished on staging git

These are merge commits on `origin/staging`. Live staging runtime for each merge is **unverified** this session.

- PR 153 / `codex/frizeo-3-payments`: verified payment on staging booking confirmation (`a447675`, 20 Dec 2026)
- PR 152: Stripe Connect booking deposits
- PR 151 / `codex/frizeo-3-premium`: premium suite
- PR 150 / `feature/frizeo-3-marketplace`: professional identity and marketplace
- PR 149 / `codex/frizeo-3-consumables`: staging credit wallets
- PR 148 / `feature/frizeo-3-entitlements`: Phase 1 entitlements
- Phase 0 foundation docs (`ed14f1a`)

`docs/marketplace/IMPLEMENTATION_STATUS.md` remains the detailed status file. It was last dated 20 Dec 2026.

## Next steps

1. User review of this workspace PR. Do not merge it automatically.
2. User review of PRs 140, 141, 142. After approval: merge order, then staging migrations and runtime checks, as a later task.
3. User decision on draft PR 98.
4. Leave PRs 154 and 155 on their own branches until those agents finish.

## Out of scope until approved

- Merge to `main` or `staging`
- Production deploy, Production Supabase, Production env, Stripe Live
- Applying remote migrations from this workspace task
