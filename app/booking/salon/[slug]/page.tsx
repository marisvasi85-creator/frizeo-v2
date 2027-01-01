import Image from "next/image";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import JsonLd from "@/app/components/JsonLd";
import PublicLocationCard from "@/app/components/location/PublicLocationCard";
import InstallAppPrompt from "@/app/components/pwa/InstallAppPrompt";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publicBookingPath } from "@/lib/booking/publicBookingPath";
import {
  resolveLocation,
  formatLocationAddress,
} from "@/lib/location/resolveLocation";
import { salonJsonLd } from "@/lib/site/jsonLd";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { resolveTenantBySlug } from "@/lib/slugs/slugRedirects";
import { fetchSalonSeoExtras } from "@/lib/seo/fetchSalonSeoExtras";
import {
  buildSalonSeoDescription,
  buildSalonSeoKeywords,
  buildSalonSeoTitle,
} from "@/lib/seo/salonSeo";
import { getSalonReviewSummary } from "@/lib/reviews/salonReviews";
import { getBarberReviewSummary } from "@/lib/reviews/barberReviews";
import { getBarberAccessModes } from "@/lib/barber-access/server";
import PublicBarberCard from "@/app/booking/_components/PublicBarberCard";
import SalonReviewsPublic, {
  SalonReviewScore,
} from "@/app/booking/_components/SalonReviewsPublic";
import RequestSalonReview from "@/app/booking/_components/RequestSalonReview";
import { publicReviewerName } from "@/lib/reviews/displayName";
import { getReviewSettings } from "@/lib/reviews/reviewSettings";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { authorReviewPath } from "@/lib/reviews/marketplaceReviews";
import ProfileLinks from "@/app/booking/_components/ProfileLinks";
import ProfileServices from "@/app/booking/_components/ProfileServices";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolveTenantBySlug(slug);

  if (!resolved) {
    return createPageMetadata({
      title: "Salon inexistent",
      description: "Pagina salonului nu a fost găsită.",
      path: `/booking/salon/${slug}`,
      noIndex: true,
      pwa: {
        startUrl: `/booking/salon/${slug}`,
        variant: "booking",
      },
    });
  }

  const salon = resolved.tenant;
  const startUrl = `/booking/salon/${resolved.canonicalSlug}`;
  const logo =
    typeof salon.logo_url === "string" && salon.logo_url
      ? salon.logo_url
      : null;

  return createPageMetadata({
    title: buildSalonSeoTitle(salon),
    description: buildSalonSeoDescription(salon),
    path: startUrl,
    keywords: buildSalonSeoKeywords(salon),
    image: logo,
    pwa: {
      startUrl,
      variant: "booking",
      label: String(salon.name),
      logo,
    },
  });
}

export default async function SalonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolved = await resolveTenantBySlug(slug);

  if (!resolved) {
    return (
      <div className="max-w-xl mx-auto p-6">
        Salon inexistent.
      </div>
    );
  }

  if (resolved.redirected) {
    permanentRedirect(`/booking/salon/${resolved.canonicalSlug}`);
  }

  const salon = resolved.tenant;
  const salonLocation = resolveLocation(salon);
  const marketplace = phase3Enabled();
  const barberQuery = supabaseAdmin.from("barbers")
    .select(`id, display_name, slug, active, avatar_url, bio, instagram_url${marketplace ? ", professional_id, online_booking_enabled" : ""}`)
    .eq("tenant_id", salon.id).eq("active", true).order("display_name");
  if (marketplace) barberQuery.eq("profile_public", true).is("professional_ended_at", null);

  const [{ data: gallery }, { data: barbers }, seoExtras, reviewSummary, reviewSettings] =
    await Promise.all([
    supabaseAdmin
      .from("salon_gallery")
      .select("*")
      .eq("tenant_id", salon.id)
      .order("created_at"),
    barberQuery.overrideTypes<Array<{
      id: string; display_name: string | null; slug: string; avatar_url: string | null;
      bio: string | null; instagram_url: string | null; professional_id?: string; online_booking_enabled?: boolean;
    }>, { merge: false }>(),
    fetchSalonSeoExtras(salon.id),
    getSalonReviewSummary(salon.id, 8),
    getReviewSettings(salon.id),
  ]);
  const ids = (barbers ?? []).flatMap((barber) => barber.professional_id ? [barber.professional_id as string] : []);
  const professionals = marketplace && ids.length
    ? (await supabaseAdmin.from("frizeo3_professionals").select("id, specialties, photo_url").in("id", ids)).data
    : [];
  const professionalById = new Map((professionals ?? []).map((professional) => [professional.id, professional]));
  const hasOnlineBooking = salon.online_booking_enabled === true &&
    (barbers ?? []).some((barber) => barber.online_booking_enabled === true);

  const streetAddress =
    (typeof salon.location_address_line === "string" &&
      salon.location_address_line.trim()) ||
    (typeof salon.address === "string" && salon.address.trim()) ||
    null;

  const accessModes = await getBarberAccessModes(
    (barbers ?? []).map((barber) => barber.id),
  );
  const barberRatings = new Map(
    await Promise.all(
      (barbers ?? []).map(async (barber) => [
        barber.id,
        await getBarberReviewSummary(salon.id, barber.id),
      ] as const),
    ),
  );

  return (
    <>
      <JsonLd
        data={salonJsonLd({
          name: String(salon.name),
          slug: resolved.canonicalSlug,
          phone: typeof salon.phone === "string" ? salon.phone : null,
          address:
            formatLocationAddress(salon) ||
            (typeof salon.address === "string" ? salon.address : null),
          streetAddress,
          city:
            typeof salon.location_city === "string"
              ? salon.location_city
              : null,
          county:
            typeof salon.location_county === "string"
              ? salon.location_county
              : null,
          postalCode:
            typeof salon.location_postal_code === "string"
              ? salon.location_postal_code
              : null,
          description:
            typeof salon.description === "string" ? salon.description : null,
          logoUrl: typeof salon.logo_url === "string" ? salon.logo_url : null,
          imageUrls: seoExtras.galleryUrls,
          latitude: salonLocation?.latitude ?? null,
          longitude: salonLocation?.longitude ?? null,
          mapsUrl: salonLocation?.mapsUrl || null,
          openingHours: seoExtras.openingHours,
          openingHoursSpecification: seoExtras.openingHoursSpecification,
          priceRange: seoExtras.priceRange,
          aggregateRating:
            reviewSummary.count > 0 && reviewSummary.average != null
              ? {
                  ratingValue: reviewSummary.average,
                  reviewCount: reviewSummary.count,
                }
              : null,
          reviews: reviewSummary.reviews.map((r) => ({
            author: publicReviewerName(r.author_name),
            reviewBody: r.comment,
            ratingValue: r.rating,
            datePublished: r.created_at,
          })),
        })}
      />
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className="bg-frz-card rounded-2xl shadow-sm border border-frz-line p-6 text-center">
          {typeof salon.logo_url === "string" && salon.logo_url && (
            <Image
              src={salon.logo_url}
              alt={`Logo ${salon.name}`}
              width={96}
              height={96}
              className="w-24 h-24 rounded-2xl object-cover mx-auto mb-4"
              priority
            />
          )}

          <h1 className="text-3xl font-bold">{String(salon.name)}</h1>

          {typeof salon.location_city === "string" &&
            salon.location_city.trim() && (
              <p className="text-frz-muted mt-2">
                Frizerie în {salon.location_city.trim()}
              </p>
            )}

          <SalonReviewScore summary={reviewSummary} salonWide={marketplace} />
          {marketplace && <ProfileLinks booking={hasOnlineBooking ? `/booking/salon/${salon.slug}#echipa` : undefined}
            review={reviewSettings?.publicRequestsEnabled ? authorReviewPath(salon.slug) : undefined} />}
          {reviewSettings?.publicRequestsEnabled ? (
            <RequestSalonReview slug={String(salon.slug)} />
          ) : null}

          {typeof salon.phone === "string" && salon.phone && (
            <p className="text-frz-muted mt-3">📞 {salon.phone}</p>
          )}

          {typeof salon.description === "string" && salon.description && (
            <p className="text-frz-ink mt-4 max-w-2xl mx-auto">
              {salon.description}
            </p>
          )}

          {gallery && gallery.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xl font-semibold mb-4">Galerie</h2>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {gallery.map((img) => (
                  <div key={img.id} className="relative w-full h-48">
                    <Image
                      src={img.image_url}
                      alt={`Galerie ${salon.name}`}
                      fill
                      sizes="(max-width: 768px) 50vw, 33vw"
                      className="object-cover rounded-xl border"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {marketplace && <SalonReviewsPublic summary={reviewSummary} salonSlug={String(salon.slug)} />}

        <div id="echipa" className="scroll-mt-6">
          <h2 className="text-2xl font-semibold mb-4">Alege frizerul</h2>

          <div className="grid gap-4">
            {barbers?.map((barber) => (
              <PublicBarberCard
                key={barber.id}
                salonName={String(salon.name)}
                bookingHref={publicBookingPath(salon.slug, barber.slug)}
                accessMode={accessModes[barber.id] ?? "open"}
                marketplace={marketplace}
                specialties={professionalById.get(barber.professional_id ?? "")?.specialties ?? []}
                bookingEnabled={!marketplace || (salon.online_booking_enabled === true && barber.online_booking_enabled === true)}
                reviewCount={barberRatings.get(barber.id)?.count ?? 0}
                reviewAverage={barberRatings.get(barber.id)?.average ?? null}
                barber={{
                  id: barber.id,
                  display_name: barber.display_name ?? null,
                  avatar_url: professionalById.get(barber.professional_id ?? "")?.photo_url ?? barber.avatar_url ?? null,
                  bio: barber.bio ?? null,
                  instagram_url: barber.instagram_url ?? null,
                }}
              />
            ))}
          </div>
        </div>
        {marketplace && <ProfileServices barbers={(barbers ?? []).map((barber) => barber.id)} />}

        {salonLocation && (
          <div className="max-w-xl mx-auto">
            <PublicLocationCard location={salonLocation} />
          </div>
        )}

        {!marketplace && <SalonReviewsPublic
          summary={reviewSummary}
          salonSlug={String(salon.slug)}
        />}
      </div>
      <InstallAppPrompt
        variant="booking"
        label={String(salon.name)}
        logo={
          typeof salon.logo_url === "string" && salon.logo_url
            ? salon.logo_url
            : null
        }
      />
    </>
  );
}
