import {pilotTenant} from "@/lib/whatsapp/onboarding";
import {origin} from "@/lib/whatsapp/meta";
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
import { onlineBookingAvailable, phase3Enabled } from "@/lib/marketplace/phase3";
import { authorReviewPath } from "@/lib/reviews/marketplaceReviews";
import { getReviewSettings } from "@/lib/reviews/reviewSettings";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publicBookingPath } from "@/lib/booking/publicBookingPath";
import ProfileLinks from "./ProfileLinks";
import ProfileServices from "./ProfileServices";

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
  professional_id?: string | null;
  profile_public?: boolean;
};

export default async function BarberBookingView({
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
  const marketplace = phase3Enabled();
  const portfolioPage = !marketplace || barber.profile_public !== false;
  const [bookable, professional, settings] = marketplace ? await Promise.all([
    onlineBookingAvailable(barber.id),
    portfolioPage && barber.professional_id ? supabaseAdmin.from("frizeo3_professionals").select("photo_url, bio, specialties, portfolio")
      .eq("id", barber.professional_id).maybeSingle().then(({ data }) => data) : null,
    typeof salon.id === "string" ? getReviewSettings(salon.id) : null,
  ]) : [true, null, null];
  const photo = portfolioPage ? professional?.photo_url || barber.avatar_url : null;
  const specialties: string[] = professional?.specialties ?? [];
  const portfolio: string[] = professional?.portfolio ?? [];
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
              {photo ? (
                <Image
                  src={photo}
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

                {portfolioPage && (professional?.bio || barber.bio) && <p className="text-frz-muted">{professional?.bio || barber.bio}</p>}

                {portfolioPage && barber.instagram_url && (
                  <a
                    href={barber.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-frz-accent text-sm block"
                  >
                    Instagram
                  </a>
                )}
                {portfolioPage && barber.facebook_url && (
                  <a
                    href={barber.facebook_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-frz-accent text-sm block"
                  >
                    Facebook
                  </a>
                )}
                {portfolioPage && barber.tiktok_url && (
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
            {specialties.length > 0 && (
              <p className="mt-4"><strong>Specializări</strong> · {specialties.join(", ")}</p>
            )}
            {portfolio.length > 0 && (
              <section className="mt-4 space-y-3">
                <h3 className="font-semibold">Portofoliu</h3>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {portfolio.map((url, index) => (
                    <li key={`${url}-${index}`}>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Lucrare ${index + 1} de ${barberName}`} loading="lazy"
                          referrerPolicy="no-referrer" className="aspect-square w-full rounded-lg object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {marketplace && portfolioPage && <ProfileLinks booking={bookable ? `${publicBookingPath(salon.slug, barberSlug)}#programare` : undefined}
              review={settings?.publicRequestsEnabled ? authorReviewPath(salon.slug, barber.id) : undefined} />}
          </div>

          {marketplace && <ProfileServices barbers={[barber.id]} />}
          {bookable ? (
            <div id="programare" className="mt-6">
              <BookingClient whatsappSalon={pilotTenant(origin,String(salon.id),process.env) ? String(salon.name || "salon") : undefined} barberId={barber.id} barberName={barberName} accessMode={barber.booking_access_mode ?? "open"} />
            </div>
          ) : <p className="mt-6 text-frz-muted">Programările online sunt momentan dezactivate.</p>}

          {marketplace && portfolioPage && (
            <section id="recenzii-frizer" className="mt-8 scroll-mt-6">
              {barberReviewSummary.reviews?.length ? (
                <SalonReviewsPublic summary={{ ...barberReviewSummary, reviews: barberReviewSummary.reviews }}
                  salonSlug={salon.slug} barberId={barber.id} />
              ) : <p className="text-frz-muted">Încă nu are evaluări</p>}
            </section>
          )}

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
