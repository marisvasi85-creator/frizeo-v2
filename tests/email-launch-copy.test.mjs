import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { launchDrafts } from "../lib/frizeo-email/launchDrafts.ts";
import { NEXT_BEST_ACTION_COPY } from "../lib/frizeo-email/lifecycle.ts";
import { renderMarketingEmail } from "../lib/frizeo-email/renderEmail.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migration = readFileSync(
  join(root, "supabase/migrations/20261231100000_frizeo3_email_launch_copy.sql"),
  "utf8",
);
const commercialRename = readFileSync(
  join(root, "supabase/migrations/20270102120000_launch_copy_noul_frizeo.sql"),
  "utf8",
);

test("launch drafts cover subscribers, Free users and inactive salons", () => {
  const drafts = launchDrafts();
  assert.equal(drafts.length, 3);
  assert.match(drafts[0].subject, /Noul Frizeo/);
  assert.match(drafts[0].body_text, /Noul Frizeo/);
  assert.doesNotMatch(drafts.map(d => `${d.subject}\n${d.preview_text}\n${d.body_text}`).join("\n"), /Frizeo 3\.0/);
  assert.match(drafts[0].body_text, /beneficiile contractate/);
  assert.match(drafts[1].body_text, /programări gratuite și nelimitate/);
  assert.match(drafts[1].body_text, /marketplace/);
  assert.match(drafts[1].body_text, /recenzii/);
  assert.match(drafts[1].body_text, /69 lei/);
  assert.match(drafts[2].subject, /Revino/);
  for (const draft of drafts) {
    assert.match(draft.body_text, /SMS-ul și WhatsApp-ul pentru salon nu sunt/);
    assert.doesNotMatch(
      `${draft.subject}\n${draft.body_text}\n${draft.footer_text}`,
      /80 de programări|Pro\+|79 lei|199 lei|pachetul de bun venit/i,
    );
    const html = renderMarketingEmail({
      ...draft,
      unsubscribeUrl: "https://staging.frizeo.ro/email/unsubscribe/fixture",
    });
    assert.match(html, /Dezabonare/);
    assert.match(html, /viewport/);
    assert.ok(draft.cta_url?.startsWith("http"));
  }
});

test("lifecycle copy no longer sells the old Free booking cap", () => {
  assert.doesNotMatch(NEXT_BEST_ACTION_COPY.continue_on_free.body, /80/);
  assert.doesNotMatch(NEXT_BEST_ACTION_COPY.analyze_upgrade.body, /80/);
  assert.match(NEXT_BEST_ACTION_COPY.continue_on_free.body, /nelimitate/);
});

test("email launch migration updates system copy without sending campaigns", () => {
  assert.match(migration, /DISABLE TRIGGER protect_system_marketing_template/);
  assert.match(migration, /ENABLE TRIGGER protect_system_marketing_template/);
  assert.match(migration, /programări nelimitate/);
  assert.match(migration, /69 lei/);
  assert.doesNotMatch(migration, /INSERT INTO public\.marketing_campaigns/);
  assert.doesNotMatch(migration, /80 de programări/);
  assert.doesNotMatch(migration, /Pro\+/);
  assert.match(migration, /v_completed >= 10 THEN 'request_review'/);
  assert.doesNotMatch(migration, /v_monthly >= 64/);
});

test("launch segment commercial name uses Noul Frizeo", () => {
  assert.match(commercialRename, /Lansare Noul Frizeo · Free activi/);
  assert.doesNotMatch(commercialRename, /INSERT INTO public\.marketing_campaigns/);
  assert.doesNotMatch(commercialRename, /UPDATE public\.subscriptions/);
  assert.doesNotMatch(commercialRename, /INSERT INTO public\.marketing_campaigns/);
});
