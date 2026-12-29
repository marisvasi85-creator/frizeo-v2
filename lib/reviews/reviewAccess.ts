import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { generateReviewToken } from "@/lib/reviews/reviewLinks";

export type ReviewBookingRow = {
  id: string;
  tenant_id: string | null;
  barber_id: string | null;
  status: string | null;
  date: string | null;
  end_time: string | null;
  expires_at: string | null;
  client_name: string | null;
  client_email: string | null;
  client_phone: string | null;
  review_token: string | null;
  cancel_token: string | null;
};

const BOOKING_FIELDS =
  "id, tenant_id, barber_id, status, date, end_time, expires_at, client_name, client_email, client_phone, review_token, cancel_token";

export async function ensureReviewToken(
  bookingId: string,
): Promise<string | null> {
  const { data: existing } = await supabaseAdmin
    .from("bookings")
    .select("id, review_token")
    .eq("id", bookingId)
    .maybeSingle();

  if (!existing) return null;
  if (typeof existing.review_token === "string" && existing.review_token) {
    return existing.review_token;
  }

  const reviewToken = generateReviewToken();
  const { data: updated, error } = await supabaseAdmin
    .from("bookings")
    .update({ review_token: reviewToken })
    .eq("id", bookingId)
    .is("review_token", null)
    .select("review_token")
    .maybeSingle();

  if (error) {
    console.error("ensureReviewToken:", error.code ?? "update_failed");
    const { data: raced } = await supabaseAdmin
      .from("bookings")
      .select("review_token")
      .eq("id", bookingId)
      .maybeSingle();
    return typeof raced?.review_token === "string" ? raced.review_token : null;
  }

  if (typeof updated?.review_token === "string" && updated.review_token) {
    return updated.review_token;
  }

  const { data: raced } = await supabaseAdmin
    .from("bookings")
    .select("review_token")
    .eq("id", bookingId)
    .maybeSingle();
  return typeof raced?.review_token === "string" ? raced.review_token : null;
}

/**
 * Dedicated review token first. Cancel tokens already sent keep working
 * for the review form only; they are not minted for new requests.
 */
export async function findBookingByReviewCredential(
  token: string,
): Promise<{ booking: ReviewBookingRow; legacy: boolean } | null> {
  const credential = token.trim();
  if (!credential || credential.length > 200) return null;

  const byReview = await supabaseAdmin
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("review_token", credential)
    .maybeSingle();

  if (byReview.error) {
    console.error("findBookingByReviewCredential:", byReview.error.code ?? "query_failed");
  }
  if (byReview.data) {
    return { booking: byReview.data as ReviewBookingRow, legacy: false };
  }

  const byCancel = await supabaseAdmin
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("cancel_token", credential)
    .maybeSingle();

  if (byCancel.error) {
    console.error("findBookingByReviewCredential legacy:", byCancel.error.code ?? "query_failed");
  }
  if (!byCancel.data) return null;
  return { booking: byCancel.data as ReviewBookingRow, legacy: true };
}
