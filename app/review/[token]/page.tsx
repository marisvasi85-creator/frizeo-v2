import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { hasSalonReviewsTable } from "@/lib/reviews/salonReviews";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { findBookingByReviewCredential } from "@/lib/reviews/reviewAccess";
import { findActiveSalonReview, resolveReviewSubjectKey } from "@/lib/reviews/reviewSubject";
import { findActiveBarberReview } from "@/lib/reviews/barberReviews";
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
  const tenantId = booking.tenant_id;
  if (!tenantId) {
    return <Notice message="Link invalid sau expirat." />;
  }
  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("name, slug, logo_url")
    .eq("id", tenantId)
    .maybeSingle();

  const salonName =
    (typeof tenant?.name === "string" && tenant.name.trim()) || "Salon";
  const salonPath =
    typeof tenant?.slug === "string" && tenant.slug
      ? `/booking/salon/${tenant.slug}`
      : "/";
  const logoUrl = typeof tenant?.logo_url === "string" ? tenant.logo_url : null;

  const { data: barber } = booking.barber_id
    ? await supabaseAdmin
        .from("barbers")
        .select("id, display_name")
        .eq("id", booking.barber_id)
        .eq("tenant_id", tenantId)
        .maybeSingle()
    : { data: null };

  const subjectKey = await resolveReviewSubjectKey({
    tenantId,
    email: booking.client_email,
    phone: booking.client_phone,
  });
  const active = await findActiveSalonReview({
    tenantId,
    bookingId: booking.id,
    subjectKey,
  });
  let existing: { rating: number; comment: string | null; approved: boolean } | null = null;
  if (active) {
    const { data } = await supabaseAdmin
      .from("salon_reviews")
      .select("rating, comment, approved")
      .eq("id", active.id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (data) {
      existing = {
        rating: Number(data.rating),
        comment: (data.comment as string | null) ?? null,
        approved: data.approved !== false,
      };
    }
  }
  const existingBarber = barber?.id
    ? await findActiveBarberReview({
        tenantId,
        barberId: barber.id,
        bookingId: booking.id,
        subjectKey,
      })
    : null;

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
        mode={existing ? "update" : "create"}
        initialRating={existing?.rating ?? null}
        initialComment={existing?.comment ?? ""}
        barberName={
          typeof barber?.display_name === "string" ? barber.display_name : null
        }
        initialBarberRating={
          existingBarber ? Number(existingBarber.rating) : null
        }
      />
    </main>
  );
}
