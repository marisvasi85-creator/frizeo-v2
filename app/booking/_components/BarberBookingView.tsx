import BookingClient from "@/app/booking/[barberId]/components/BookingClient";
import JsonLd from "@/app/components/JsonLd";
import PublicLocationCard from "@/app/components/location/PublicLocationCard";
import Image from "next/image";
import { barberBookingJsonLd } from "@/lib/site/jsonLd";
import {
  resolveBarberLocation,
  formatLocationAddress,
} from "@/lib/location/resolveLocation";
import type { BarberLocationFields } from "@/lib/location/types";
import type { BookingAccessMode } from "@/lib/barber-access/types";
import { publicReviewerName } from "@/lib/reviews/displayName";
import type { SalonReviewSummary } from "@/lib/reviews/salonReviews";
import SalonReviewsPublic, { SalonReviewScore } from "./SalonReviewsPublic";
import type { BarberReviewSummary } from "@/lib/reviews/barberReviews";

type Salon = {
  name?: string | null;
  slug: string;
  phone?: string | null;
  description?: string | null;
  logo_url?: string | null;
  address?: string | null;
  [key: string]: unknown;
};

type Barber = BarberLocationFields & {
  id: string;
  display_name?: string | null;
  slug?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  tiktok_url?: string | null;
  booking_access_mode?: BookingAccessMode | null;
};

export default function BarberBookingView({
  salon,
  barber,
  barberSlug,
  reviewSummary = { count: 0, average: null, reviews: [] },
  barberReviewSummary = { count: 0, average: null },
}: {
  salon: Salon;
  barber: Barber;
  barberSlug: string;
  reviewSummary?: SalonReviewSummary;
  barberReviewSummary?: BarberReviewSummary;
}) {
  const barberName = barber.display_name || "Frizer";
  const bookingLocation = resolveBarberLocation(salon, barber);
  const streetAddress =
    (typeof salon.location_address_line === "string" &&
      salon.location_address_line.trim()) ||
    (typeof salon.address === "string" && salon.address.trim()) ||
    null;

  return (
    <>
      <JsonLd
        data={barberBookingJsonLd({
          salon: {
            name: String(salon.name || "Salon"),
            slug: salon.slug,
            aggregateRating:
              reviewSummary.count > 0 && reviewSummary.average != null
                ? {
                    ratingValue: reviewSummary.average,
                    reviewCount: reviewSummary.count,
                  }
                : null,
            reviews: reviewSummary.reviews.map((review) => ({
              author: publicReviewerName(review.author_name),
              reviewBody: review.comment,
              ratingValue: review.rating,
              datePublished: review.created_at,
            })),
            phone: salon.phone,
            address: formatLocationAddress(salon) || salon.address,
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
            description: salon.description,
            logoUrl: salon.logo_url,
            latitude: bookingLocation?.latitude ?? null,
            longitude: bookingLocation?.longitude ?? null,
            mapsUrl: bookingLocation?.mapsUrl || null,
          },
          barberName,
          barberSlug,
        })}
      />
      <div className="bg-frz-bg min-h-screen text-frz-ink">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <div className="bg-frz-card border border-frz-line rounded-2xl p-6 mb-6">
            <div className="flex flex-col md:flex-row gap-6 items-center">
              {salon.logo_url && (
                <Image
                  src={salon.logo_url}
                  alt={`Logo ${salon.name}`}
                  width={96}
                  height={96}
                  className="w-24 h-24 rounded-2xl object-cover"
                  priority
                />
              )}

              <div>
                <h1 className="text-3xl font-bold">{String(salon.name || "Salon")}</h1>
                <SalonReviewScore summary={reviewSummary} salonWide />

                {salon.phone && (
                  <p className="text-frz-muted mt-2">📞 {salon.phone}</p>
                )}
              </div>
            </div>

            {salon.description && (
              <p className="mt-4 text-frz-ink">{salon.description}</p>
            )}
          </div>

          <div className="bg-frz-card border border-frz-line rounded-2xl p-6 mb-8">
            <div className="flex items-center gap-4">
              {barber.avatar_url ? (
                <Image
                  src={barber.avatar_url}
                  alt={`${barberName} — ${String(salon.name || "Salon")}`}
                  width={80}
                  height={80}
                  className="w-20 h-20 rounded-full object-cover"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-frz-fog" />
              )}

              <div>
                <h2 className="text-xl font-semibold">{barberName}</h2>

                {barberReviewSummary.count > 0 && barberReviewSummary.average != null ? (
                  <p className="mt-1 text-sm font-medium text-amber-600">
                    ★ {barberReviewSummary.average.toFixed(1)} · {barberReviewSummary.count}{" "}
                    {barberReviewSummary.count === 1 ? "evaluare" : "evaluări"}
                  </p>
                ) : null}

                {barber.bio && <p className="text-frz-muted">{barber.bio}</p>}

                {barber.instagram_url && (
                  <a
                    href={barber.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-frz-accent text-sm block"
                  >
                    Instagram
                  </a>
                )}
                {barber.facebook_url && (
                  <a
                    href={barber.facebook_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-frz-accent text-sm block"
                  >
                    Facebook
                  </a>
                )}
                {barber.tiktok_url && (
                  <a
                    href={barber.tiktok_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-frz-accent text-sm block"
                  >
                    TikTok
                  </a>
                )}
              </div>
            </div>
          </div>

          <BookingClient
            barberId={barber.id}
            barberName={barberName}
            accessMode={barber.booking_access_mode ?? "open"}
          />

          {bookingLocation && (
            <div className="mt-8 max-w-xl mx-auto">
              <PublicLocationCard location={bookingLocation} />
            </div>
          )}

          {reviewSummary.reviews.length > 0 && (
            <div className="mt-8">
              <SalonReviewsPublic
                summary={reviewSummary}
                salonSlug={salon.slug}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
