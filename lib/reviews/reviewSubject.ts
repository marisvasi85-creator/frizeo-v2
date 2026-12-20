import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  normalizeReviewEmail,
  normalizeReviewPhone,
  reviewSubjectKey,
} from "@/lib/reviews/clientKey";
import {
  decideReviewRequest,
  reviewPauseUntil,
  type ActiveSalonReview,
  type ReviewRequestDecision,
} from "@/lib/reviews/reviewPolicy";
import type { ReviewChannel } from "@/lib/reviews/reviewPolicyTypes";

type ContactState = {
  proactiveCount: number;
  pausedUntil: string | null;
  optedOut: boolean;
};

const EMPTY_STATE: ContactState = {
  proactiveCount: 0,
  pausedUntil: null,
  optedOut: false,
};

function missingRelation(error: { code?: string | null; message?: string | null } | null) {
  if (!error) return false;
  const code = (error.code ?? "").toUpperCase();
  if (code === "42P01" || code === "PGRST205" || code === "42703") return true;
  const message = (error.message ?? "").toLowerCase();
  return message.includes("does not exist") || message.includes("schema cache");
}

export async function resolveReviewSubjectKey(input: {
  tenantId: string;
  email?: string | null;
  phone?: string | null;
}): Promise<string | null> {
  const email = normalizeReviewEmail(input.email);
  if (email) return `email:${email}`;
  const phone = normalizeReviewPhone(input.phone);
  if (!phone) return null;
  const emailsOnPhone = await emailsSharingPhone(input.tenantId, phone);
  if (emailsOnPhone === "ambiguous") return null;
  return reviewSubjectKey({ phone, emailsOnPhone });
}

async function emailsSharingPhone(
  tenantId: string,
  phone: string,
): Promise<string[] | "ambiguous"> {
  const local = phone.slice(2);
  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select("client_email, client_phone, client_name")
    .eq("tenant_id", tenantId)
    .ilike("client_phone", `%${local}%`)
    .limit(201);

  if (error) {
    console.error("emailsSharingPhone:", error.code ?? "query_failed");
    return "ambiguous";
  }
  if ((data ?? []).length > 200) return "ambiguous";

  const emails = new Set<string>();
  const names = new Set<string>();
  for (const row of data ?? []) {
    if (normalizeReviewPhone(row.client_phone as string | null) !== phone) continue;
    const email = normalizeReviewEmail(row.client_email as string | null);
    if (email) emails.add(email);
    const name = String((row as { client_name?: string | null }).client_name ?? "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    if (name) names.add(name);
  }
  if (names.size > 1) return "ambiguous";
  return [...emails];
}

async function loadState(tenantId: string, subjectKey: string): Promise<ContactState> {
  const { data, error } = await supabaseAdmin
    .from("salon_review_contact_state")
    .select("proactive_count, paused_until, opted_out")
    .eq("tenant_id", tenantId)
    .eq("subject_key", subjectKey)
    .maybeSingle();

  if (error) {
    if (!missingRelation(error)) {
      console.error("loadState:", error.code ?? "query_failed");
    }
    return EMPTY_STATE;
  }
  if (!data) return EMPTY_STATE;
  return {
    proactiveCount: Number(data.proactive_count ?? 0),
    pausedUntil: (data.paused_until as string | null) ?? null,
    optedOut: data.opted_out === true,
  };
}

async function sameAsk(
  tenantId: string,
  subjectKey: string,
  bookingId: string,
  channel: ReviewChannel,
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("salon_review_prompts")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("subject_key", subjectKey)
    .eq("booking_id", bookingId)
    .eq("channel", channel)
    .maybeSingle();
  if (error) {
    if (!missingRelation(error)) console.error("sameAsk:", error.code ?? "query_failed");
    return false;
  }
  return Boolean(data?.id);
}

export async function findActiveSalonReview(input: {
  tenantId: string;
  bookingId: string;
  subjectKey: string | null;
}): Promise<ActiveSalonReview | null> {
  const { data: byBooking, error: bookingError } = await supabaseAdmin
    .from("salon_reviews")
    .select("id, approved, active")
    .eq("tenant_id", input.tenantId)
    .eq("booking_id", input.bookingId)
    .maybeSingle();

  if (bookingError && !missingRelation(bookingError)) {
    console.error("findActiveSalonReview booking:", bookingError.code ?? "query_failed");
  }
  if (byBooking?.id && byBooking.active !== false) {
    return { id: byBooking.id as string, approved: byBooking.approved !== false };
  }

  if (!input.subjectKey || input.subjectKey.startsWith("booking:")) return null;

  const { data, error } = await supabaseAdmin
    .from("salon_reviews")
    .select("id, approved")
    .eq("tenant_id", input.tenantId)
    .eq("subject_key", input.subjectKey)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    if (!missingRelation(error)) {
      console.error("findActiveSalonReview subject:", error.code ?? "query_failed");
    }
    return null;
  }
  if (!data?.id) return null;
  return { id: data.id as string, approved: data.approved !== false };
}

export async function evaluateReviewRequest(input: {
  tenantId: string;
  bookingId: string;
  email?: string | null;
  phone?: string | null;
  channel: ReviewChannel;
  now?: Date;
}): Promise<{ subjectKey: string; decision: ReviewRequestDecision }> {
  const resolved = await resolveReviewSubjectKey(input);
  const subjectKey = resolved ?? `booking:${input.bookingId}`;
  const [activeReview, state, prompted] = await Promise.all([
    findActiveSalonReview({
      tenantId: input.tenantId,
      bookingId: input.bookingId,
      subjectKey: resolved,
    }),
    loadState(input.tenantId, subjectKey),
    sameAsk(input.tenantId, subjectKey, input.bookingId, input.channel),
  ]);

  return {
    subjectKey,
    decision: decideReviewRequest({
      channel: input.channel,
      activeReview,
      proactiveCount: state.proactiveCount,
      pausedUntil: state.pausedUntil,
      optedOut: state.optedOut,
      sameAsk: prompted,
      now: input.now,
    }),
  };
}

export async function recordProactiveReviewAsk(input: {
  tenantId: string;
  subjectKey: string;
  bookingId: string;
  channel: Exclude<ReviewChannel, "public">;
  now?: Date;
}): Promise<void> {
  const now = input.now ?? new Date();
  const { data, error } = await supabaseAdmin
    .from("salon_review_prompts")
    .insert({
      tenant_id: input.tenantId,
      subject_key: input.subjectKey,
      booking_id: input.bookingId,
      channel: input.channel,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505" || missingRelation(error)) return;
    console.error("recordProactiveReviewAsk:", error.code ?? "insert_failed");
    return;
  }
  if (!data?.id) return;

  const state = await loadState(input.tenantId, input.subjectKey);
  const { error: stateError } = await supabaseAdmin
    .from("salon_review_contact_state")
    .upsert(
      {
        tenant_id: input.tenantId,
        subject_key: input.subjectKey,
        proactive_count: state.proactiveCount + 1,
        paused_until: reviewPauseUntil(now),
        opted_out: state.optedOut,
        updated_at: now.toISOString(),
      },
      { onConflict: "tenant_id,subject_key" },
    );

  if (stateError && !missingRelation(stateError)) {
    console.error("recordProactiveReviewAsk state:", stateError.code ?? "upsert_failed");
  }
}

export async function setReviewPreference(input: {
  tenantId: string;
  subjectKey: string;
  action: "later" | "opt_out";
  now?: Date;
}): Promise<void> {
  const now = input.now ?? new Date();
  const state = await loadState(input.tenantId, input.subjectKey);
  const { error } = await supabaseAdmin.from("salon_review_contact_state").upsert(
    {
      tenant_id: input.tenantId,
      subject_key: input.subjectKey,
      proactive_count: state.proactiveCount,
      paused_until: reviewPauseUntil(now),
      opted_out: input.action === "opt_out" ? true : state.optedOut,
      updated_at: now.toISOString(),
    },
    { onConflict: "tenant_id,subject_key" },
  );
  if (error && !missingRelation(error)) {
    console.error("setReviewPreference:", error.code ?? "upsert_failed");
  }
}

export async function suppressOpenReviewInvites(input: {
  tenantId: string;
  subjectKey: string | null;
  bookingId: string | null;
}): Promise<void> {
  const patch = {
    email_status: "skipped",
    last_error: "already_reviewed",
    claim_token: null,
    claimed_at: null,
    updated_at: new Date().toISOString(),
  };
  if (input.bookingId) {
    await supabaseAdmin.from("salon_review_invites").update(patch)
      .eq("tenant_id", input.tenantId).eq("booking_id", input.bookingId)
      .in("email_status", ["none", "pending", "failed"]);
  }

  if (!input.subjectKey || input.subjectKey.startsWith("booking:")) return;
  await supabaseAdmin
    .from("salon_review_invites")
    .update(patch)
    .eq("tenant_id", input.tenantId)
    .eq("subject_key", input.subjectKey)
    .in("email_status", ["none", "pending", "failed"]);
}
