import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type BarberReviewSummary = {
  count: number;
  average: number | null;
};

export async function getBarberReviewSummary(
  tenantId: string,
  barberId: string,
): Promise<BarberReviewSummary> {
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
