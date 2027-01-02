# Current tasks

Updated 2 Jan 2027 while finishing launch gates. Do not invent status. Unverified items stay marked.

Base for this release branch: `main` `e5d6ed9`. Staging integrated: `d9895e8`.
Do not edit another agent's open branch.

## Active

| Task | Branch | PR | Agent | Blocker / next |
|---|---|---|---|---|
| Frizeo 3.0 production release prep | `cursor/frizeo-3-production-release-3b88` | 176, base `main` | Cursor | NOT READY. Launch flag works only on Production runtime. Marketplace and premium follow the release gate after migrations. Do not merge, apply Production migrations, or change Stripe Live without owner approval. |
| WhatsApp pilot | `feature/frizeo-3-whatsapp-integration` | draft 155, base `codex/phase6-commercial` | Codex | Leave this PR alone. WhatsApp is not commercially available. |
| Legal copy proposals | `cursor/legal-copy-proposals-3b88` | 166, base `main` | Cursor | Proposal only. Do not publish and do not change this PR. |

## Recently finished

- PR 175: Frizeo 3.0 legal documents merged to staging (`d9895e8`, 1 Jan 2027). Staging DPA is `dpa-2027-01-02`. Production legal pages are not published yet.
- PR 173: Frizeo 3.0 email launch (`27c06e1`, 31 Dec 2026). Three launch campaigns remain drafts. No email was sent or scheduled.
- PR 171: Frizeo 3.0 commercial copy (`d4dcb23`, 31 Dec 2026).
- PR 169: Frizeo 2.0 integrations (`c944165`, 31 Dec 2026). Direct Post and live publishing stay off.
- PR 168: Phase 6 commercial integration (`f3b5f08`, 30 Dec 2026).
- PR 165: recovered historical materials kept in `archive/` (`9dd3e7f`).
- PR 164: public UI fixes merged to `main` (`fdad08d`).
- PR 87: email host noindex merged to `main` (`e5d6ed9`).
- PR 167: launch lots recorded on staging. Do not treat that older note as the current production state.

## Next steps

1. Wait for owner approval before merging the release PR or launching production.
2. After approval: backup Production, apply the prepared migrations, create Stripe Live prices 69/39, then set `FRIZEO_3_RELEASE=true`.
3. Keep WhatsApp, new SMS, Stripe Connect, and unvalidated live integrations off.
4. Finish local MacBook setup in the local Cursor session: Docker, Supabase CLI, then `bash scripts/setup-local-dev.sh`. Cloud cannot configure that machine.
5. Replace `SENTRY_AUTH_TOKEN` before turning source-map upload back on.
6. Do not send the launch campaigns.

## Out of scope until approved

- Merge to `main`
- Production deploy, Production Supabase, Production env, Stripe Live
- Applying remote migrations
- Opening DPA acceptance on production
- Changing PR 155 or PR 166
