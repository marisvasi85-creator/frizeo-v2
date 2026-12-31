import {
  LEGAL_COMPANY,
  LEGAL_PRICING,
  companyWhatsAppUrl,
} from "@/lib/legal/company";
import { getPricingOffer } from "@/lib/billing/pricingOffer";
import { phase1Enabled } from "@/lib/billing/phase1";
import type { FaqItem } from "@/lib/site/faqContent";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site/metadata";
import { pageUrl } from "@/lib/site/pageMetadata";

function planOfferPrice(price: string): string | null {
  const match = price.match(/(\d+)/);
  return match ? match[1] : null;
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: LEGAL_COMPANY.name,
    legalName: LEGAL_COMPANY.name,
    url: LEGAL_COMPANY.website,
    logo: pageUrl("/icon.png"),
    email: LEGAL_COMPANY.email,
    telephone: LEGAL_COMPANY.phoneE164,
    sameAs: [companyWhatsAppUrl()],
    address: {
      "@type": "PostalAddress",
      addressCountry: "RO",
      addressLocality: "Arad",
      streetAddress: LEGAL_COMPANY.address,
    },
  };
}

export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: LEGAL_COMPANY.website,
    description: SITE_DESCRIPTION,
    inLanguage: "ro-RO",
    publisher: {
      "@type": "Organization",
      name: LEGAL_COMPANY.name,
      url: LEGAL_COMPANY.website,
    },
  };
}

function catalogPlans() {
  return phase1Enabled() ? getPricingOffer().plans : LEGAL_PRICING.plans;
}

export function softwareApplicationJsonLd() {
  const paidPlans = catalogPlans().filter((plan) => plan.slug === "pro" || plan.slug === "pro-plus");

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: LEGAL_COMPANY.website,
    description: SITE_DESCRIPTION,
    offers: paidPlans.map((plan) => ({
      "@type": "Offer",
      name: plan.name,
      price: planOfferPrice(plan.price) || "0",
      priceCurrency: "RON",
      url: pageUrl("/pricing"),
    })),
  };
}

/** Offer-uri complete pentru pagina de prețuri. */
export function pricingSoftwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: pageUrl("/pricing"),
    description: SITE_DESCRIPTION,
    offers: catalogPlans().map((plan) => {
      const price = planOfferPrice(plan.price);
      return {
        "@type": "Offer",
        name: plan.name,
        description: [plan.barbers, plan.bookings, ...plan.features].join(". "),
        url: pageUrl("/pricing"),
        priceCurrency: "RON",
        availability: "https://schema.org/InStock",
        ...(price != null ? { price } : {}),
      };
    }),
  };
}

export function faqPageJsonLd(
  faqs: FaqItem[],
  options?: { path?: string; name?: string }
) {
  const path = options?.path ?? "/";
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: options?.name ?? `Întrebări frecvente — ${SITE_NAME}`,
    url: pageUrl(path),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function howToJsonLd(input: {
  name: string;
  description: string;
  path: string;
  steps: Array<{ name: string; text: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    description: input.description,
    url: pageUrl(input.path),
    inLanguage: "ro-RO",
    step: input.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function webPageJsonLd(input: {
  name: string;
  description: string;
  path: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: input.name,
    description: input.description,
    url: pageUrl(input.path),
    inLanguage: "ro-RO",
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: LEGAL_COMPANY.website,
    },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: pageUrl(item.path),
    })),
  };
}

export function contactPageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${SITE_NAME}`,
    url: pageUrl("/contact"),
    mainEntity: {
      "@type": "Organization",
      name: LEGAL_COMPANY.name,
      email: LEGAL_COMPANY.email,
      telephone: LEGAL_COMPANY.phoneE164,
      url: LEGAL_COMPANY.website,
      sameAs: [companyWhatsAppUrl()],
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: LEGAL_COMPANY.email,
          telephone: LEGAL_COMPANY.phoneE164,
          availableLanguage: ["Romanian"],
        },
        {
          "@type": "ContactPoint",
          contactType: "billing support",
          email: LEGAL_COMPANY.billingEmail,
          telephone: LEGAL_COMPANY.phoneE164,
          availableLanguage: ["Romanian"],
        },
      ],
    },
  };
}

type SalonJsonLdInput = {
  name: string;
  slug: string;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  imageUrls?: string[] | null;
  streetAddress?: string | null;
  city?: string | null;
  county?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  openingHours?: string[] | null;
  openingHoursSpecification?: Array<Record<string, unknown>> | null;
  priceRange?: string | null;
  mapsUrl?: string | null;
  aggregateRating?: {
    ratingValue: number;
    reviewCount: number;
  } | null;
  reviews?: Array<{
    author: string;
    reviewBody?: string | null;
    ratingValue: number;
    datePublished?: string | null;
  }> | null;
};

export function salonJsonLd(salon: SalonJsonLdInput) {
  const images = [
    ...(salon.logoUrl ? [salon.logoUrl] : []),
    ...(salon.imageUrls || []),
  ].filter(Boolean);

  const hasStructuredAddress =
    Boolean(salon.streetAddress) ||
    Boolean(salon.city) ||
    Boolean(salon.address);

  return {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    name: salon.name,
    url: pageUrl(`/booking/salon/${salon.slug}`),
    ...(salon.phone ? { telephone: salon.phone } : {}),
    ...(salon.description ? { description: salon.description } : {}),
    ...(images.length === 1
      ? { image: images[0] }
      : images.length > 1
        ? { image: images }
        : {}),
    ...(salon.priceRange ? { priceRange: salon.priceRange } : {}),
    ...(salon.mapsUrl ? { hasMap: salon.mapsUrl } : {}),
    ...(salon.openingHours && salon.openingHours.length > 0
      ? { openingHours: salon.openingHours }
      : {}),
    ...(salon.openingHoursSpecification &&
    salon.openingHoursSpecification.length > 0
      ? { openingHoursSpecification: salon.openingHoursSpecification }
      : {}),
    ...(salon.aggregateRating && salon.aggregateRating.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: salon.aggregateRating.ratingValue,
            reviewCount: salon.aggregateRating.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(salon.reviews && salon.reviews.length > 0
      ? {
          review: salon.reviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.author },
            reviewRating: {
              "@type": "Rating",
              ratingValue: r.ratingValue,
              bestRating: 5,
              worstRating: 1,
            },
            ...(r.reviewBody ? { reviewBody: r.reviewBody } : {}),
            ...(r.datePublished ? { datePublished: r.datePublished } : {}),
          })),
        }
      : {}),
    ...(hasStructuredAddress
      ? {
          address: {
            "@type": "PostalAddress",
            ...(salon.streetAddress
              ? { streetAddress: salon.streetAddress }
              : salon.address
                ? { streetAddress: salon.address }
                : {}),
            ...(salon.city ? { addressLocality: salon.city } : {}),
            ...(salon.county ? { addressRegion: salon.county } : {}),
            ...(salon.postalCode ? { postalCode: salon.postalCode } : {}),
            addressCountry: "RO",
          },
        }
      : {}),
    ...(typeof salon.latitude === "number" &&
    typeof salon.longitude === "number"
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: salon.latitude,
            longitude: salon.longitude,
          },
        }
      : {}),
  };
}

type BarberBookingJsonLdInput = {
  salon: SalonJsonLdInput;
  barberName: string;
  barberSlug: string;
};

export function barberBookingJsonLd({
  salon,
  barberName,
  barberSlug,
}: BarberBookingJsonLdInput) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `Programare online — ${barberName}`,
    url: pageUrl(`/booking/salon/${salon.slug}/${barberSlug}`),
    description: `Programează-te online la ${barberName}, ${salon.name}.`,
    isPartOf: salonJsonLd(salon),
    about: {
      "@type": "Person",
      name: barberName,
    },
  };
}

export function jsonLdGraph(
  ...items: Record<string, unknown>[]
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": items.map(({ "@context": _context, ...rest }) => rest),
  };
}
