import { notFound } from "next/navigation";
import { publicBookingPath, publicSalonPath } from "@/lib/booking/publicBookingPath";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { authorReviewProof } from "@/lib/reviews/marketplaceReviews";
import ReviewForm from "../../[token]/ReviewForm";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function VerifiedAuthorReviewPage({ params }: { params: Promise<{ token: string }> }) {
  if (!phase3Enabled()) notFound();
  const { token } = await params;
  const target = await authorReviewProof(token);
  if (!target) return <p className="mx-auto max-w-lg p-6">Linkul de confirmare este invalid, a expirat sau a fost deja folosit.</p>;
  return (
    <main className="mx-auto max-w-lg p-6">
      <ReviewForm authorReview token={token} salonName={target.salon.name} clientName=""
        salonPath={target.barber?.slug ? publicBookingPath(target.salon.slug, target.barber.slug) : publicSalonPath(target.salon.slug)}
        barberName={target.barber?.display_name} />
    </main>
  );
}
