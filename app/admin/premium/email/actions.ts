"use server";

import { redirect } from "next/navigation";
import { requireTenantAccess, isAuthError } from "@/lib/auth/requireTenantAccess";
import { getPremiumAccess, phase4Enabled, premiumDenialMessage } from "@/lib/billing/premium";
import { isValidEmail } from "@/lib/auth/credentials";
import { zonedDateTimeToUtcMs } from "@/lib/bookings/bookingTimezone";
import { salonEmailRun } from "@/lib/frizeo-email/salonDelivery";
import { supabaseAdmin } from "@/lib/supabase/admin";

const page = "/admin/premium/email";
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

function finish(message: string): never {
  redirect(`${page}?message=${encodeURIComponent(message)}`);
}

async function actor(requirePremium: boolean) {
  if (!phase4Enabled()) redirect("/admin/dashboard");
  const auth = await requireTenantAccess(["owner", "manager"]);
  if (isAuthError(auth)) redirect("/login");
  if (requirePremium && !(await getPremiumAccess(auth.tenantId, "frizeo_email")).allowed) {
    finish(premiumDenialMessage("frizeo_email", "premium_required"));
  }
  return auth;
}

function field(data: FormData, key: string, limit: number) {
  return String(data.get(key) ?? "").trim().slice(0, limit);
}

export async function registerContact(data: FormData) {
  const { tenantId, user } = await actor(true);
  const address = field(data, "email", 254).toLowerCase();
  const evidence = field(data, "evidence", 250);
  if (!isValidEmail(address) || evidence.length < 5 || data.get("consent") !== "on") {
    finish("Completează adresa de email și dovada consimțământului.");
  }
  const { error } = await supabaseAdmin.from("frizeo3_email_contacts").insert({
    tenant_id: tenantId, address, segment: field(data, "segment", 60).toLowerCase(),
    evidence, registered_by: user.id,
  });
  finish(error?.code === "23505" ? "Adresa este deja înregistrată în salon. Un contact dezabonat rămâne exclus."
    : error ? "Contactul nu a putut fi salvat." : "Contactul a fost salvat.");
}

export async function revokeContact(data: FormData) {
  const { tenantId } = await actor(false);
  const id = field(data, "id", 100);
  if (!uuid.test(id)) finish("Contact invalid.");
  const { data: contact, error } = await supabaseAdmin.from("frizeo3_email_contacts")
    .update({ unsubscribed_at: new Date().toISOString() }).eq("tenant_id", tenantId)
    .eq("id", id).is("unsubscribed_at", null).select("id").maybeSingle();
  finish(!error && contact ? "Contactul a fost dezabonat." : "Contactul nu a putut fi actualizat.");
}

export async function createCampaign(data: FormData) {
  const { tenantId, user } = await actor(true);
  const subject = field(data, "subject", 120);
  const message = field(data, "body", 6000);
  if (!subject || !message) finish("Completează subiectul și mesajul.");
  const cadence = data.get("weekly") === "on" ? "weekly" : "once";
  if (cadence === "weekly" && !(await getPremiumAccess(tenantId, "automations")).allowed) {
    finish(premiumDenialMessage("automations", "premium_required"));
  }
  const { error } = await supabaseAdmin.from("frizeo3_email_campaigns").insert({
    tenant_id: tenantId, created_by: user.id, subject, message,
    segment: field(data, "segment", 60).toLowerCase(), cadence,
  });
  finish(error ? "Campania nu a putut fi salvată." : "Draft salvat.");
}

export async function scheduleCampaign(data: FormData) {
  const { tenantId } = await actor(true);
  const id = field(data, "id", 100);
  if (!uuid.test(id)) finish("Campanie invalidă.");
  const schedule = field(data, "schedule", 25);
  const [day, time] = schedule.split("T");
  if (schedule && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(schedule)) finish("Data programării este invalidă.");
  const timestamp = schedule ? zonedDateTimeToUtcMs(day, time) : Date.now();
  if (!Number.isFinite(timestamp) || timestamp < Date.now() - 60_000 || timestamp > Date.now() + 366 * 86_400_000) {
    finish("Programează campania în următoarele 12 luni.");
  }
  const { data: campaign } = await supabaseAdmin.from("frizeo3_email_campaigns").select("cadence")
    .eq("id", id).eq("tenant_id", tenantId).eq("state", "draft").maybeSingle();
  if (!campaign) finish("Campania nu este disponibilă.");
  if (campaign.cadence === "weekly" && !(await getPremiumAccess(tenantId, "automations")).allowed) {
    finish(premiumDenialMessage("automations", "premium_required"));
  }
  const { data: saved, error } = await supabaseAdmin.from("frizeo3_email_campaigns")
    .update({ state: "scheduled", next_run_at: new Date(timestamp).toISOString() })
    .eq("id", id).eq("tenant_id", tenantId).eq("state", "draft").select("id").maybeSingle();
  finish(error || !saved ? "Campania nu a putut fi programată." : "Campania a fost programată.");
}

export async function stopCampaign(data: FormData) {
  const { tenantId } = await actor(false);
  const id = field(data, "id", 100);
  if (!uuid.test(id)) finish("Campanie invalidă.");
  const { error } = await supabaseAdmin.from("frizeo3_email_campaigns").update({ state: "cancelled", next_run_at: null })
    .eq("tenant_id", tenantId).eq("id", id);
  finish(error ? "Campania nu a putut fi oprită." : "Campania a fost oprită.");
}

export async function runEmailQueue() {
  const { tenantId } = await actor(true);
  let result;
  try {
    result = await salonEmailRun(tenantId);
  } catch {
    finish("Coada nu a putut fi procesată momentan.");
  }
  const limit = result.blocked === "audience_limit" ? " Audiența depășește 100 de contacte. Alege un segment mai mic."
    : result.blocked ? " O parte dintre operațiuni așteaptă accesul sau cota disponibilă." : "";
  finish(`Am pus ${result.queued} mesaje în coadă și am procesat ${result.processed}.${limit}`);
}
