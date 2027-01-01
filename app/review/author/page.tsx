import { notFound } from "next/navigation";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { authorReviewTarget } from "@/lib/reviews/marketplaceReviews";
import RequestAuthorReview from "./RequestAuthorReview";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function AuthorReviewPage({ searchParams }: {
  searchParams: Promise<{ salon?: string; barber?: string }>;
}) {
  if (!phase3Enabled()) notFound();
  const { salon, barber } = await searchParams;
  const target = await authorReviewTarget(typeof salon === "string" ? salon : "", typeof barber === "string" ? barber : undefined);
  if (!target) notFound();
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Lasă o recenzie pentru {target.barber?.display_name || target.salon.name}</h1>
      <p>Confirmă emailul pentru a publica sau actualiza recenzia. Adresa rămâne privată.</p>
      <RequestAuthorReview salon={target.salon.slug} barber={target.barber?.id} />
    </main>
  );
}
