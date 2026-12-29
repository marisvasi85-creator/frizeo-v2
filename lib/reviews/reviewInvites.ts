import "server-only";

import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/email";
import { salonReviewRequestSubject, salonReviewRequestTemplate } from "@/lib/email/templates/salon-review-request";
import { isPreview, isStaging, isStagingBackgroundJobsEnabled } from "@/lib/app/environment";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import {
  REVIEW_EMAIL_COOLDOWN_MS,
  REVIEW_INVITE_MAX_ATTEMPTS,
  emailCooldownActive,
  isAutoInviteDue,
  reviewEmailSuppressed,
  whatsAppReviewMessage,
  whatsAppShareUrl,
} from "@/lib/reviews/invitePolicy";
import { ensureReviewToken } from "@/lib/reviews/reviewAccess";
import { escapeHtml, reviewUrlForToken } from "@/lib/reviews/reviewLinks";
import {
  isStagingNotificationBlocked,
  stagingEmailAllowed,
} from "@/lib/notifications/stagingRecipientGuard";
import { getReviewSettings } from "@/lib/reviews/reviewSettings";
import {
  evaluateReviewRequest,
  recordProactiveReviewAsk,
} from "@/lib/reviews/reviewSubject";
import { proactiveReviewMessage } from "@/lib/reviews/reviewPolicy";

export type InviteBooking = {
  id: string;
  tenant_id: string;
  barber_id: string | null;
  status: string | null;
  date: string | null;
  end_time: string | null;
  expires_at: string | null;
  client_name: string | null;
  client_email: string | null;
  client_phone: string | null;
};

type InviteRow = {
  id: string;
  booking_id: string;
  email_status: string;
  email_channel: string | null;
  attempt_count: number;
  sent_at: string | null;
  last_error: string | null;
  claim_token: string | null;
};

function suppressed(): boolean {
  return reviewEmailSuppressed({
    staging: isStaging(),
    preview: isPreview(),
    jobsEnabled: isStagingBackgroundJobsEnabled(),
  });
}

async function salonBrand(tenantId: string): Promise<{ name: string; logoUrl: string | null }> {
  const { data } = await supabaseAdmin
    .from("tenants")
    .select("name, logo_url")
    .eq("id", tenantId)
    .maybeSingle();
  const name = typeof data?.name === "string" ? data.name.trim() : "";
  return {
    name: name || "salon",
    logoUrl: typeof data?.logo_url === "string" ? data.logo_url : null,
  };
}

async function inviteForBooking(bookingId: string): Promise<InviteRow | null> {
  const { data } = await supabaseAdmin
    .from("salon_review_invites")
    .select("id, booking_id, email_status, email_channel, attempt_count, sent_at, last_error, claim_token")
    .eq("booking_id", bookingId)
    .maybeSingle();
  return (data as InviteRow | null) ?? null;
}

async function ensureInviteRow(
  booking: InviteBooking,
  subjectKey?: string | null,
): Promise<InviteRow | null> {
  const existing = await inviteForBooking(booking.id);
  if (existing) {
    if (subjectKey && !subjectKey.startsWith("booking:")) {
      await supabaseAdmin
        .from("salon_review_invites")
        .update({ subject_key: subjectKey })
        .eq("id", existing.id)
        .is("subject_key", null);
    }
    return existing;
  }
  const { data, error } = await supabaseAdmin
    .from("salon_review_invites")
    .insert({
      tenant_id: booking.tenant_id,
      booking_id: booking.id,
      email_status: "none",
      subject_key: subjectKey && !subjectKey.startsWith("booking:") ? subjectKey : null,
    })
    .select("id, booking_id, email_status, email_channel, attempt_count, sent_at, last_error, claim_token")
    .maybeSingle();
  if (error) {
    return inviteForBooking(booking.id);
  }
  return (data as InviteRow | null) ?? null;
}

export async function buildReviewShare(booking: InviteBooking, salon: string) {
  const token = await ensureReviewToken(booking.id);
  if (!token) return null;
  const reviewUrl = reviewUrlForToken(token);
  const message = whatsAppReviewMessage({
    clientName: booking.client_name || "Client",
    salonName: salon,
    reviewUrl,
  });
  return {
    reviewUrl,
    whatsappUrl: whatsAppShareUrl(message, booking.client_phone),
    message,
  };
}

async function deliverReviewEmail(input: {
  booking: InviteBooking;
  channel: "auto" | "manual" | "public";
}): Promise<{ ok: true; status: "sent" | "skipped" } | { ok: false; message: string }> {
  const decision = canClientLeaveReview(input.booking);
  if (!decision.ok) return { ok: false, message: decision.message };
  const email = input.booking.client_email?.trim().toLowerCase() ?? "";
  if (!email || !email.includes("@")) {
    return { ok: false, message: "Programarea nu are o adresă de email." };
  }

  const evaluation = await evaluateReviewRequest({
    tenantId: input.booking.tenant_id,
    bookingId: input.booking.id,
    email: input.booking.client_email,
    phone: input.booking.client_phone,
    channel: input.channel,
  });
  if (evaluation.decision.action === "suppress") {
    if (input.channel === "auto") {
      const invite = await ensureInviteRow(input.booking, evaluation.subjectKey);
      if (invite) {
        await supabaseAdmin
          .from("salon_review_invites")
          .update({
            email_status: "skipped",
            email_channel: "auto",
            last_error: evaluation.decision.reason,
            claim_token: null,
            claimed_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", invite.id);
      }
      return { ok: true, status: "skipped" };
    }
    return { ok: false, message: proactiveReviewMessage(evaluation.decision.reason) };
  }

  const invite = await ensureInviteRow(input.booking, evaluation.subjectKey);
  if (!invite) return { ok: false, message: "Solicitarea nu a putut fi înregistrată." };
  const updating = evaluation.decision.action === "update";
  if (!updating && invite.email_status === "sent" && emailCooldownActive(invite.sent_at)) {
    return { ok: false, message: "Un email a fost trimis deja pentru această programare." };
  }
  if (invite.attempt_count >= REVIEW_INVITE_MAX_ATTEMPTS && invite.email_status === "failed") {
    return { ok: false, message: "Emailul nu a putut fi trimis după mai multe încercări." };
  }

  const claim = randomUUID();
  const nowIso = new Date().toISOString();
  const stale = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const cooldownBefore = new Date(Date.now() - REVIEW_EMAIL_COOLDOWN_MS).toISOString();
  // Quoted timestamps: PostgREST splits unquoted values on "." and ":".
  // The sent-cooldown clause is in the same update, so two clicks cannot both send.
  const claimable = updating
    ? `or(claim_token.is.null,claimed_at.lt."${stale}")`
    : `and(or(claim_token.is.null,claimed_at.lt."${stale}"),or(email_status.neq.sent,sent_at.lt."${cooldownBefore}"))`;
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("salon_review_invites")
    .update({
      claim_token: claim,
      claimed_at: nowIso,
      email_channel: input.channel,
      updated_at: nowIso,
    })
    .eq("id", invite.id)
    .or(claimable)
    .select("id")
    .maybeSingle();

  if (claimError || !claimed) {
    if (claimError) {
      console.error("deliverReviewEmail claim:", claimError.code ?? "claim_failed");
    }
    return { ok: false, message: "Solicitarea este deja în curs." };
  }

  if (suppressed() && !stagingEmailAllowed(email)) {
    await supabaseAdmin
      .from("salon_review_invites")
      .update({
        email_status: "skipped",
        email_channel: input.channel,
        last_error: "disabled_on_staging",
        claim_token: null,
        claimed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", invite.id)
      .eq("claim_token", claim);
    return { ok: true, status: "skipped" };
  }

  const token = await ensureReviewToken(input.booking.id);
  if (!token) {
    await supabaseAdmin
      .from("salon_review_invites")
      .update({
        claim_token: null,
        claimed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", invite.id)
      .eq("claim_token", claim);
    return { ok: false, message: "Linkul de recenzie nu a putut fi pregătit." };
  }
  const brand = await salonBrand(input.booking.tenant_id);
  const reviewUrl = reviewUrlForToken(token);

  try {
    await sendEmail({
      to: email,
      subject: salonReviewRequestSubject(
        brand.name,
        updating ? "update" : "create",
      ),
      html: salonReviewRequestTemplate({
        clientName: input.booking.client_name || "Client",
        salonName: brand.name,
        reviewUrl,
        purpose: updating ? "update" : "create",
        logoUrl: brand.logoUrl,
        unsubscribeUrl: `${reviewUrl}#preferinte`,
      }),
    });
  } catch (error) {
    const blocked = isStagingNotificationBlocked(error);
    const message = error instanceof Error ? error.message.slice(0, 300) : "send_failed";
    await supabaseAdmin
      .from("salon_review_invites")
      .update({
        email_status: blocked ? "skipped" : "failed",
        email_channel: input.channel,
        attempt_count: invite.attempt_count + 1,
        last_error: blocked ? "staging_recipient_blocked" : message,
        available_at: blocked
          ? null
          : new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        claim_token: null,
        claimed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", invite.id)
      .eq("claim_token", claim);
    return { ok: false, message: "Emailul nu a putut fi trimis." };
  }

  await supabaseAdmin
    .from("salon_review_invites")
    .update({
      email_status: "sent",
      email_channel: input.channel,
      attempt_count: invite.attempt_count + 1,
      sent_at: new Date().toISOString(),
      last_error: null,
      claim_token: null,
      claimed_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invite.id)
    .eq("claim_token", claim);

  if (input.channel === "auto" || input.channel === "manual") {
    await recordProactiveReviewAsk({
      tenantId: input.booking.tenant_id,
      subjectKey: evaluation.subjectKey,
      bookingId: input.booking.id,
      channel: input.channel,
    });
  }

  return { ok: true, status: "sent" };
}

export async function sendManualReviewEmail(booking: InviteBooking) {
  return deliverReviewEmail({ booking, channel: "manual" });
}

export async function sendPublicReviewEmail(booking: InviteBooking) {
  return deliverReviewEmail({ booking, channel: "public" });
}

export async function markReviewLinkCopied(booking: InviteBooking) {
  const invite = await ensureInviteRow(booking);
  if (!invite) return;
  await supabaseAdmin
    .from("salon_review_invites")
    .update({
      link_copied_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", invite.id);
}

export async function markWhatsAppPrepared(booking: InviteBooking) {
  const invite = await ensureInviteRow(booking);
  if (!invite) return;
  await supabaseAdmin
    .from("salon_review_invites")
    .update({
      whatsapp_prepared_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", invite.id);
}

export async function loadInviteBooking(
  bookingId: string,
  tenantId: string,
): Promise<InviteBooking | null> {
  const { data } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, tenant_id, barber_id, status, date, end_time, expires_at, client_name, client_email, client_phone",
    )
    .eq("id", bookingId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!data?.tenant_id) return null;
  return data as InviteBooking;
}

type DueBooking = InviteBooking & { client_email: string };

export async function processAutomaticReviewInvites(limit = 20): Promise<{
  examined: number;
  sent: number;
  skipped: number;
  failed: number;
}> {
  const result = { examined: 0, sent: 0, skipped: 0, failed: 0 };
  if (suppressed()) return result;

  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const { data: settingsRows, error: settingsError } = await supabaseAdmin
    .from("salon_review_settings")
    .select("tenant_id, delay_minutes")
    .eq("auto_requests_enabled", true);

  if (settingsError || !settingsRows?.length) return result;

  const delayByTenant = new Map(
    settingsRows.map((row) => [row.tenant_id as string, Number(row.delay_minutes)]),
  );
  const tenantIds = [...delayByTenant.keys()];

  const { data: bookings } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, tenant_id, barber_id, status, date, end_time, expires_at, client_name, client_email, client_phone",
    )
    .in("tenant_id", tenantIds)
    .in("status", ["confirmed", "completed"])
    .gte("date", since)
    .not("client_email", "is", null)
    .limit(200);

  const rows = (bookings ?? []) as DueBooking[];
  if (rows.length === 0) return result;

  const ids = rows.map((row) => row.id);
  const [{ data: reviews }, { data: invites }] = await Promise.all([
    supabaseAdmin.from("salon_reviews").select("booking_id").in("booking_id", ids),
    supabaseAdmin
      .from("salon_review_invites")
      .select("booking_id, email_status, sent_at")
      .in("booking_id", ids),
  ]);

  const reviewed = new Set(
    (reviews ?? []).map((row) => row.booking_id as string).filter(Boolean),
  );
  const inviteByBooking = new Map(
    (invites ?? []).map((row) => [row.booking_id as string, row]),
  );

  const due = rows.filter((booking) => {
    const invite = inviteByBooking.get(booking.id);
    if (invite?.email_status === "sent" || invite?.email_status === "skipped") {
      return false;
    }
    return isAutoInviteDue({
      booking,
      hasEmail: Boolean(booking.client_email),
      hasReview: reviewed.has(booking.id),
      autoEnabled: true,
      delayMinutes: delayByTenant.get(booking.tenant_id) ?? 30,
    });
  });

  for (const booking of due.slice(0, limit)) {
    result.examined += 1;
    const sent = await deliverReviewEmail({ booking, channel: "auto" });
    if (!sent.ok) result.failed += 1;
    else if (sent.status === "skipped") result.skipped += 1;
    else result.sent += 1;
  }

  return result;
}

export async function findPublicReviewBooking(input: {
  tenantId: string;
  email: string;
}): Promise<InviteBooking | null> {
  const email = input.email.trim().toLowerCase();
  const { data } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, tenant_id, barber_id, status, date, end_time, expires_at, client_name, client_email, client_phone",
    )
    .eq("tenant_id", input.tenantId)
    .ilike("client_email", email)
    .in("status", ["confirmed", "completed"])
    .order("date", { ascending: false })
    .limit(20);

  const rows = (data ?? []) as InviteBooking[];
  const eligible: InviteBooking[] = [];
  for (const booking of rows) {
    if (booking.client_email?.trim().toLowerCase() !== email) continue;
    if (!canClientLeaveReview(booking).ok) continue;
    eligible.push(booking);
  }
  eligible.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return eligible[0] ?? null;
}

export async function listInvitesForAdmin(tenantId: string) {
  const { data, error } = await supabaseAdmin
    .from("salon_review_invites")
    .select(
      "id, booking_id, email_status, email_channel, attempt_count, sent_at, last_error, link_copied_at, whatsapp_prepared_at",
    )
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) return null;

  const bookingIds = (data ?? []).map((row) => row.booking_id as string);
  const { data: bookings } = bookingIds.length
    ? await supabaseAdmin
        .from("bookings")
        .select("id, client_name, date")
        .in("id", bookingIds)
        .eq("tenant_id", tenantId)
    : { data: [] };

  const names = new Map(
    (bookings ?? []).map((row) => [
      row.id as string,
      {
        clientName: (row.client_name as string) || "Client",
        date: (row.date as string) || "",
      },
    ]),
  );

  return (data ?? []).map((row) => ({
    id: row.id as string,
    bookingId: row.booking_id as string,
    clientName: names.get(row.booking_id as string)?.clientName ?? "Client",
    date: names.get(row.booking_id as string)?.date ?? "",
    emailStatus: row.email_status as string,
    emailChannel: (row.email_channel as string | null) ?? null,
    attemptCount: Number(row.attempt_count ?? 0),
    sentAt: (row.sent_at as string | null) ?? null,
    lastError: (row.last_error as string | null) ?? null,
    linkCopiedAt: (row.link_copied_at as string | null) ?? null,
    whatsappPreparedAt: (row.whatsapp_prepared_at as string | null) ?? null,
  }));
}

export async function countSentInvites(tenantId: string): Promise<number | null> {
  const { count, error } = await supabaseAdmin
    .from("salon_review_invites")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("email_status", "sent");
  if (error) return null;
  return count ?? 0;
}

export async function countReviewedAfterInvite(tenantId: string): Promise<number | null> {
  const { data: invites, error } = await supabaseAdmin
    .from("salon_review_invites")
    .select("booking_id")
    .eq("tenant_id", tenantId)
    .eq("email_status", "sent");
  if (error) return null;
  const ids = (invites ?? []).map((row) => row.booking_id as string);
  if (ids.length === 0) return 0;
  const { count, error: reviewError } = await supabaseAdmin
    .from("salon_reviews")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .in("booking_id", ids);
  if (reviewError) return null;
  return count ?? 0;
}

export async function notifyOwnersOfNewReview(tenantId: string, salon: string) {
  const settings = await getReviewSettings(tenantId);
  if (settings && !settings.notifyOwnerOnReview) return;

  const { data: members } = await supabaseAdmin
    .from("tenant_users")
    .select("user_id, role")
    .eq("tenant_id", tenantId)
    .in("role", ["owner", "manager"])
    .limit(5);

  for (const member of members ?? []) {
    if (!member.user_id) continue;
    const { data } = await supabaseAdmin.auth.admin.getUserById(member.user_id);
    const email = data.user?.email;
    if (!email) continue;
    try {
      await sendEmail({
        to: email,
        subject: `Recenzie nouă la ${salon}`,
        html: `<p>Ai primit o recenzie nouă pentru ${escapeHtml(salon)}.</p><p>O poți citi în Frizeo, la Recenzii salon.</p>`,
      });
    } catch (error) {
      console.error("notifyOwnersOfNewReview:", error instanceof Error ? error.name : "send_failed");
    }
  }
}
