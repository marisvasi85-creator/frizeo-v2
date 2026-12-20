import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import BarberBookingView from "@/app/booking/_components/BarberBookingView";
import InstallAppPrompt from "@/app/components/pwa/InstallAppPrompt";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publicBookingPath, stableBookingPath } from "@/lib/booking/publicBookingPath";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { getSalonReviewSummary } from "@/lib/reviews/salonReviews";
import { getBarberReviewSummary } from "@/lib/reviews/barberReviews";
import { phase3Enabled, transferredProfilePath } from "@/lib/marketplace/phase3";

const getBarberWithSalon = cache(async (barberId: string) => {
  const { data: barber, error } = await supabaseAdmin
    .from("barbers")
    .select(
      `
      *,
      tenant:tenants (*)
    `,
    )
    .eq("id", barberId)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    console.error("GET BARBER BY ID:", error);
    return null;
  }

  if (!barber?.tenant) {
    return null;
  }

  return {
    barber,
    salon: barber.tenant as Record<string, unknown> & {
      name: string;
      slug: string;
    },
  };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ barberId: string }>;
}): Promise<Metadata> {
  const { barberId } = await params;
  const result = await getBarberWithSalon(barberId);

  const path = phase3Enabled() && result?.barber.profile_public && result.salon.slug && result.barber.slug
    ? publicBookingPath(result.salon.slug, result.barber.slug) : stableBookingPath(barberId);

  if (!result) {
    return createPageMetadata({
      title: "Frizer indisponibil",
      description: "Pagina de programări nu a fost găsită.",
      path,
      noIndex: true,
      pwa: { startUrl: path, variant: "booking" },
    });
  }

  const barberName = result.barber.display_name || "Frizer";
  const salonName = result.salon.name;
  const logo =
    typeof result.barber.avatar_url === "string"
      ? result.barber.avatar_url
      : typeof result.salon.logo_url === "string"
        ? result.salon.logo_url
        : null;

  return createPageMetadata({
    title: `Programare online — ${barberName}`,
    description: `Programează-te la ${barberName}, ${salonName}. Alege serviciul, data și ora disponibilă.`,
    path,
    noIndex: phase3Enabled() && result.barber.profile_public === false,
    keywords: [barberName, salonName, "programare frizer online"],
    pwa: {
      startUrl: path,
      variant: "booking",
      label: barberName,
      logo,
    },
  });
}

export default async function BarberIdBookingPage({
  params,
}: {
  params: Promise<{ barberId: string }>;
}) {
  const { barberId } = await params;
  const result = await getBarberWithSalon(barberId);

  if (!result) {
    const target = await transferredProfilePath(barberId);
    if (target) redirect(target);
    notFound();
  }

  const barberSlug = result.barber.slug || barberId;
  const barberName = result.barber.display_name || "Frizer";
  const salonId = typeof result.salon.id === "string" ? result.salon.id : "";
  const reviewSummary = salonId
    ? await getSalonReviewSummary(salonId, 8)
    : { count: 0, average: null, reviews: [] };
  const barberReviewSummary = salonId
    ? await getBarberReviewSummary(salonId, result.barber.id, 8)
    : { count: 0, average: null };
  const logo =
    typeof result.barber.avatar_url === "string"
      ? result.barber.avatar_url
      : typeof result.salon.logo_url === "string"
        ? result.salon.logo_url
        : null;

  return (
    <>
      <BarberBookingView
        salon={result.salon}
        barber={result.barber}
        barberSlug={barberSlug}
        reviewSummary={reviewSummary}
        barberReviewSummary={barberReviewSummary}
      />
      <InstallAppPrompt
        variant="booking"
        label={barberName}
        logo={logo}
      />
    </>
  );
}
