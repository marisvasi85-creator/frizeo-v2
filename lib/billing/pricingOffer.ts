import { commercial } from "./commercial";
import { OFFER, type OfferSlug } from "./catalog";
import { LEGAL_PRICING } from "@/lib/legal/company";
import { phase1Enabled, provisionalBusinessPrice } from "./phase1";

export function getPricingOffer() {
  if (!phase1Enabled()) return LEGAL_PRICING;

  const features: Record<OfferSlug, string[]> = {
    free: ["Calendar și servicii", "Notificări email", "Pagină publică", "Acces demonstrativ configurabil"],
    pro: ["Funcționalități premium", "Pentru întreaga echipă"],
    "pro-plus": ["Funcționalități premium", "Invitații pentru echipă"],
    business: ["Configurație provizorie", "Funcționalități premium pentru echipă"],
    custom: ["Ofertă personalizată", "Suport dedicat"],
  };
  const plans = (Object.keys(OFFER) as OfferSlug[])
    .filter((slug):boolean => slug === "free" || slug === "pro")
    .map((slug) => {
      const plan = OFFER[slug];
      return {
        slug,
        name: plan.name,
        price: slug==="pro" ? commercial.base+" lei" : plan.price === null ? "La cerere" : `${slug === "business" ? provisionalBusinessPrice() : plan.price} lei`,
        priceNote: plan.price === null ? undefined : "/ lună",
        barbers: slug==="pro" ? "Primul inclus, apoi "+commercial.extra+" lei/frizer" : plan.seats === null ? "Peste 5 frizeri" : plan.seats === 1 ? "1 frizer" : `Până la ${plan.seats} frizeri`,
        bookings: "Programări nelimitate",
        highlighted: slug === "pro",
        sms: false,
        features: features[slug],
        cta: slug === "business" || slug === "custom"
          ? { label: "Contactează-ne", href: "/contact" }
          : { label: "Începe cu Free", href: "/signup" },
      };
    });
  return {
    plans,
    trialDays: 0,
    includedNote: "Email inclus. În noua ofertă, SMS-ul va fi disponibil ca achiziție separată.",
    trialNote: "Programări gratuite și nelimitate pe orice plan. Conturile noi încep cu Free.",
  };
}
