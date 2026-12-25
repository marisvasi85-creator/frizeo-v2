import {reserveCredit,finishCredit} from "@/lib/billing/consumables/ledger";
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getAppUrl } from "@/lib/app/getAppUrl";
import { consumePremiumAccess, getPremiumAccess, phase4Enabled } from "@/lib/billing/premium";
import { recordPremiumUsage } from "@/lib/billing/premiumUsage";
import { MarketingProviderError, sendMarketingEmail } from "@/lib/frizeo-email/provider";
import { escapeHtml } from "@/lib/reviews/reviewLinks";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ClaimedDelivery = { id: string; campaign_id: string; contact_id: string };
const RUN_BATCH = 15;
const MAX_CAMPAIGN_CONTACTS = 100;

export async function salonEmailRun(tenantId: string) {
  if (!phase4Enabled()) throw new Error("premium_unavailable");
  const [email, automation] = await Promise.all([
    getPremiumAccess(tenantId, "frizeo_email"), getPremiumAccess(tenantId, "automations"),
  ]);
  if (!email.allowed) return { queued: 0, processed: 0, blocked: "premium_required" };
  const now = new Date();
  const stale = new Date(now.getTime() - 15 * 60_000).toISOString();
  await supabaseAdmin.from("frizeo3_email_deliveries").update({ state: "uncertain", finished_at: now.toISOString() })
    .eq("tenant_id", tenantId).eq("state", "processing").lt("claimed_at", stale);
  const { data: due, error: dueError } = await supabaseAdmin.from("frizeo3_email_campaigns")
    .select("id, cadence, next_run_at").eq("tenant_id", tenantId).eq("state", "scheduled")
    .lte("next_run_at", now.toISOString()).order("next_run_at").limit(5);
  if (dueError) throw new Error("queue_read_failed");
  let queued = 0;
  let blocked: string | null = null;
  for (const campaign of due ?? []) {
    const key = `email-run:${campaign.id}:${campaign.next_run_at}`;
    if (campaign.cadence === "weekly") {
      const admitted = await consumePremiumAccess(tenantId, automation, key);
      if (!admitted.ok && admitted.reason !== "duplicate") {
        blocked = admitted.reason;
        continue;
      }
    }
    const { data, error } = await supabaseAdmin.rpc("frizeo3_queue_salon_email", {
      p_tenant: tenantId, p_campaign: campaign.id, p_max_contacts: MAX_CAMPAIGN_CONTACTS,
    });
    if (error) throw new Error("queue_write_failed");
    if (data < 0) {
      blocked = "audience_limit";
      continue;
    }
    queued += Number(data ?? 0);
    if (campaign.cadence === "weekly" && data > 0) await recordPremiumUsage({
      tenantId, capability: "automations", provider: "local", model: null, key, outcome: "success",
    });
  }
  const { data, error } = await supabaseAdmin.rpc("frizeo3_claim_salon_emails", { p_tenant: tenantId, p_limit: RUN_BATCH });
  if (error) throw new Error("queue_claim_failed");
  let processed = 0;
  const claimed = (data ?? []) as ClaimedDelivery[];
  for (let index = 0; index < claimed.length; index += 1) {
    const row = claimed[index];
    const [campaign, contact] = await Promise.all([
      supabaseAdmin.from("frizeo3_email_campaigns").select("id, subject, message, state, cadence")
        .eq("tenant_id", tenantId).eq("id", row.campaign_id).maybeSingle(),
      supabaseAdmin.from("frizeo3_email_contacts").select("id, unsubscribed_at")
        .eq("tenant_id", tenantId).eq("id", row.contact_id).maybeSingle(),
    ]);
    if (campaign.error || contact.error) {
      await returnPending(tenantId, claimed.slice(index));
      throw new Error("delivery_read_failed");
    }
    if (!campaign.data || !contact.data || campaign.data.state === "cancelled" || contact.data.unsubscribed_at) {
      await finishDelivery(tenantId, row.id, "skipped");
      continue;
    }
    if (campaign.data.cadence === "weekly" && !automation.allowed) {
      await returnPending(tenantId, [row]);
      continue;
    }
    const creditKey="delivery:"+row.id;
    if (email.metered && await reserveCredit(tenantId,"email",creditKey)!=="reserved") {
      await returnPending(tenantId,claimed.slice(index));
      blocked="unavailable";
      break;
    }
    const admitted = await consumePremiumAccess(tenantId, email, `delivery:${row.id}`);
    if (!admitted.ok) {
      if (email.metered) await finishCredit(tenantId,"email",creditKey,"released");
      if (admitted.reason === "duplicate") {
        await finishDelivery(tenantId, row.id, "uncertain");
        continue;
      }
      blocked = admitted.reason;
      await returnPending(tenantId, claimed.slice(index));
      break;
    }
    const outcome=await deliver(tenantId, row, campaign.data);
    if (email.metered) await finishCredit(tenantId,"email",creditKey,outcome==="failed"?"released":outcome==="uncertain"?"uncertain":"settled");
    processed += 1;
  }
  return { queued, processed, blocked };
}

function returnPending(tenantId: string, rows: ClaimedDelivery[]) {
  return supabaseAdmin.from("frizeo3_email_deliveries").update({ state: "pending", claimed_at: null })
    .eq("tenant_id", tenantId).eq("state", "processing").in("id", rows.map((row) => row.id));
}

async function finishDelivery(tenantId: string, id: string,
  state: "sent" | "simulated" | "skipped" | "failed" | "uncertain", reference?: string,
) {
  const { error } = await supabaseAdmin.from("frizeo3_email_deliveries")
    .update({ state, provider_reference: reference ?? null, finished_at: new Date().toISOString() })
    .eq("tenant_id", tenantId).eq("id", id).eq("state", "processing");
  if (error) throw new Error("delivery_write_failed");
}

async function deliver(tenantId: string, row: ClaimedDelivery, campaign: { subject: string; message: string; cadence: string }) {
  const key = `delivery:${row.id}`;
  if (process.env.FRIZEO_3_PREMIUM_EMAIL_SANDBOX !== "resend") {
    await finishDelivery(tenantId, row.id, "simulated");
    await recordPremiumUsage({ tenantId, capability: "frizeo_email", provider: "local", model: null, key, outcome: "simulated" });
    return "simulated";
  }
  const token = randomBytes(32).toString("base64url");
  const { error } = await supabaseAdmin.from("frizeo3_email_unsubscribe_tokens")
    .insert({ digest: salonUnsubscribeDigest(token), tenant_id: tenantId, contact_id: row.contact_id });
  if (error) {
    await finishDelivery(tenantId, row.id, "failed");
    return "failed";
  }
  const unsubscribe = new URL(`/email/unsubscribe/salon/${token}`, getAppUrl()).toString();
  try {
    const result = await sendMarketingEmail({
      // Staging provider checks use the provider's synthetic recipient.
      to: "delivered@resend.dev",
      subject: campaign.subject,
      html: `<p>${escapeHtml(campaign.message).replaceAll("\n", "<br>")}</p><p><a href="${escapeHtml(unsubscribe)}">Dezabonare</a></p>`,
      text: `${campaign.message}\n\nDezabonare: ${unsubscribe}`,
      kind: campaign.cadence === "weekly" ? "marketing-automation" : "marketing-campaign",
      idempotencyKey: `frizeo3-salon-email/${row.id}`,
    });
    await finishDelivery(tenantId, row.id, "sent", result.messageId);
    await recordPremiumUsage({ tenantId, capability: "frizeo_email", provider: "resend", model: null, key, outcome: "success" });
  } catch (error) {
    const outcome = error instanceof MarketingProviderError && !error.temporary ? "failed" : "uncertain";
    await finishDelivery(tenantId, row.id, outcome);
    await recordPremiumUsage({ tenantId, capability: "frizeo_email", provider: "resend", model: null, key, outcome });
    return outcome;
  }
}

export function salonUnsubscribeDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
