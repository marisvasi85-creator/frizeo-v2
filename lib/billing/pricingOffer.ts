import { commercial } from "./commercial";
import { OFFER, type OfferSlug } from "./catalog";
import { LEGAL_PRICING } from "@/lib/legal/company";
import { phase1Enabled, provisionalBusinessPrice } from "./phase1";

export function getPricingOffer() {
  if (!phase1Enabled()) return LEGAL_PRICING;

  const features: Record<OfferSlug, string[]> = {
    free: [
      "Calendar, clienți și recenzii",
      "Statistici de bază",
      "Notificări email",
      "Pagină publică a salonului",
    ],
    pro: [
      "Marketing AI, Asistent AI și Frizeo Email",
      "Statistici avansate și automatizări",
      "Invitații pentru echipă, în limita locurilor plătite",
    ],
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
          : { label: slug === "pro" ? "Creează cont" : "Începe cu Free", href: "/signup" },
      };
    });
  return {
    plans,
    trialDays: 0,
    includedNote: "Email inclus, inclusiv reminder-ele. Pe oferta nouă, SMS-ul nu este încă disponibil. Abonații existenți își păstrează beneficiile contractate, inclusiv SMS-ul inclus acolo unde a fost contractat.",
    trialNote: "Programări gratuite și nelimitate. Conturile noi încep cu Free, fără trial automat.",
  };
}
