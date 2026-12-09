import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { hasSalonReviewsTable } from "@/lib/reviews/salonReviews";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { findBookingByReviewCredential } from "@/lib/reviews/reviewAccess";
import ReviewForm from "./ReviewForm";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  return createPageMetadata({
    title: "Lasă o recenzie",
    description: "Spune cum a fost programarea ta.",
    path: `/review/${token}`,
    noIndex: true,
  });
}

function Notice({
  message,
  salonPath,
}: {
  message: string;
  salonPath?: string;
}) {
  return (
    <main className="max-w-md mx-auto px-6 py-16 text-center space-y-4 text-frz-ink">
      <p>{message}</p>
      {salonPath ? (
        <a href={salonPath} className="text-sm underline">
          Vezi salonul
        </a>
      ) : null}
    </main>
  );
}

export default async function ReviewPage({ params }: Props) {
  const { token } = await params;

  if (!(await hasSalonReviewsTable())) {
    return <Notice message="Recenziile nu sunt activate încă." />;
  }

  const found = await findBookingByReviewCredential(token);
  if (!found?.booking.tenant_id) {
    return <Notice message="Link invalid sau expirat." />;
  }

  const booking = found.booking;
  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("name, slug, logo_url")
    .eq("id", booking.tenant_id)
    .maybeSingle();

  const salonName =
    (typeof tenant?.name === "string" && tenant.name.trim()) || "Salon";
  const salonPath =
    typeof tenant?.slug === "string" && tenant.slug
      ? `/booking/salon/${tenant.slug}`
      : "/";
  const logoUrl = typeof tenant?.logo_url === "string" ? tenant.logo_url : null;

  const { data: existing } = await supabaseAdmin
    .from("salon_reviews")
    .select("id")
    .eq("booking_id", booking.id)
    .maybeSingle();

  if (existing) {
    return (
      <Notice
        message="Ai lăsat deja o recenzie pentru această programare. Mulțumim!"
        salonPath={salonPath}
      />
    );
  }

  const decision = canClientLeaveReview({
    status: booking.status,
    date: booking.date,
    end_time: booking.end_time,
    expires_at: booking.expires_at,
  });

  if (!decision.ok) {
    return <Notice message={decision.message} salonPath={salonPath} />;
  }

  return (
    <main className="max-w-md mx-auto px-6 py-16">
      <ReviewForm
        token={token}
        salonName={salonName}
        clientName={
          (typeof booking.client_name === "string" && booking.client_name) ||
          "Client"
        }
        salonPath={salonPath}
        logoUrl={logoUrl}
      />
    </main>
  );
}
