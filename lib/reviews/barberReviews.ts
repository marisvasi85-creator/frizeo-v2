import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { getMarketplaceReviewSummary, type SalonReview } from "./salonReviews";

export type BarberReviewSummary = {
  count: number;
  average: number | null;
  reviews?: SalonReview[];
};

export async function getBarberReviewSummary(
  tenantId: string,
  barberId: string,
  limit = 0,
): Promise<BarberReviewSummary> {
  if (phase3Enabled()) return getMarketplaceReviewSummary(tenantId, barberId, 0, limit);
  const { data, error } = await supabaseAdmin
    .from("barber_reviews")
    .select("rating")
    .eq("tenant_id", tenantId)
    .eq("barber_id", barberId)
    .eq("active", true)
    .eq("approved", true);

  if (error || !data?.length) return { count: 0, average: null };
  const ratings = data
    .map((row) => Number(row.rating))
    .filter((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5);
  if (!ratings.length) return { count: 0, average: null };
  return {
    count: ratings.length,
    average: Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)),
  };
}

export async function findActiveBarberReview(input: {
  tenantId: string;
  barberId: string;
  bookingId: string;
  subjectKey: string | null;
}) {
  if (phase3Enabled()) {
    const { data: barber } = await supabaseAdmin.from("barbers").select("professional_id")
      .eq("tenant_id", input.tenantId).eq("id", input.barberId).maybeSingle();
    if (barber?.professional_id && input.subjectKey?.startsWith("email:")) {
      const { data } = await supabaseAdmin.from("barber_reviews").select("id, rating, comment, approved")
        .eq("professional_id", barber.professional_id).eq("global_subject_key", input.subjectKey).eq("active", true).maybeSingle();
      return data;
    }
  }
  let query = supabaseAdmin
    .from("barber_reviews")
    .select("id, rating, comment, approved")
    .eq("tenant_id", input.tenantId)
    .eq("barber_id", input.barberId)
    .eq("active", true);
  query = input.subjectKey
    ? query.eq("subject_key", input.subjectKey)
    : query.eq("booking_id", input.bookingId);
  const { data } = await query.maybeSingle();
  return data ?? null;
}
