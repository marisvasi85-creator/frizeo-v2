import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import { publicReviewerName } from "@/lib/reviews/displayName";
import { getMarketplaceReviewSummary, getSalonReviewPage } from "@/lib/reviews/salonReviews";
import { phase3Enabled } from "@/lib/marketplace/phase3";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limited = await enforceRateLimit(req, {
    bucket: "salon-reviews-public",
    limit: 60,
    windowSeconds: 60,
  });
  if (limited) return limited;

  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug")?.trim() ?? "";
  const offset = Math.max(0, Math.trunc(Number(searchParams.get("offset") ?? 0) || 0));
  if (!slug || offset > 500) {
    return NextResponse.json({ reviews: [], count: 0 });
  }

  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!tenant?.id) return NextResponse.json({ reviews: [], count: 0 });

  const barberId = searchParams.get("barber");
  if (barberId && phase3Enabled()) {
    const { data: barber } = await supabaseAdmin.from("barbers").select("id")
      .eq("id", barberId).eq("tenant_id", tenant.id).eq("active", true).eq("profile_public", true)
      .is("professional_ended_at", null).maybeSingle();
    if (!barber) return NextResponse.json({ reviews: [], count: 0 });
  }
  const page = barberId && phase3Enabled()
    ? await getMarketplaceReviewSummary(tenant.id, barberId, offset, 10)
    : await getSalonReviewPage(tenant.id, offset, 10);
  return NextResponse.json({
    count: page.count,
    average: page.average,
    reviews: page.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      author_name: publicReviewerName(review.author_name),
      comment: review.comment,
      created_at: review.created_at,
      owner_reply: review.owner_reply,
      verification: review.verification,
    })),
  });
}
