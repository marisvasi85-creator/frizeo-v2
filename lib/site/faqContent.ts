import { LEGAL_COMPANY, LEGAL_PRICING } from "@/lib/legal/company";
import { getPricingOffer } from "@/lib/billing/pricingOffer";
import { phase1Enabled } from "@/lib/billing/phase1";

export type FaqItem = {
  question: string;
  answer: string;
};

/** FAQ citabile de AI / GEO — fapte aliniate cu planurile și copy-ul legal. */
export const FRIZEO_FAQS: FaqItem[] = [
  {
    question: "Ce este Frizeo?",
    answer:
      "Frizeo este un software pentru frizerii, barbershop-uri și saloane din România: aplicație pentru programări online cu link personal, calendar, notificări email/SMS (în funcție de plan), Marketing AI, director local și sync Google Calendar.",
  },
  {
    question: "Pentru cine este Frizeo?",
    answer:
      "Pentru frizeri independenți și pentru saloane sau barbershop-uri cu echipă. Fie că lucrezi singur sau ai mai mulți colegi, Frizeo se adaptează modului tău de lucru.",
  },
  {
    question: "Cât costă Frizeo?",
    answer: getPricingOffer().plans.filter((plan) => plan.slug !== "business")
      .map((plan) => `${plan.name}: ${plan.price} ${plan.priceNote ?? ""} (${plan.barbers}, ${plan.bookings.toLowerCase()}).`)
      .join(" "),
  },
  {
    question: "Frizeo are perioadă de trial?",
    answer: phase1Enabled()
      ? "Conturile noi pornesc pe Free, fără trial automat. Dacă oferta este activă, saloanele eligibile pot revendica Welcome Pack după o vizită online finalizată. Demo-ul de rapoarte începe separat."
      : `${LEGAL_PRICING.trialNote} După trial poți rămâne pe Free sau trece la un plan plătit.`,
  },
  {
    question: "Frizeo trimite SMS-uri la clienți?",
    answer: getPricingOffer().includedNote,
  },
  {
    question: "Trebuie să instalez o aplicație?",
    answer:
      "Nu. Frizeo rulează în browser, pe telefon sau desktop. Nu există comision pe programări și nu e nevoie de instalare pentru frizer sau client.",
  },
  {
    question: "Pot invita alți frizeri în echipă?",
    answer: phase1Enabled()
      ? "Da, acolo unde planul include invitații. Frizerii activi și invitațiile în așteptare folosesc locurile salonului."
      : "Pe Pro+: până la 3 locuri. Planul Custom se configurează individual.",
  },
  {
    question: "Cum se programează clienții?",
    answer:
      "Distribui link-ul tău (Instagram, WhatsApp, Google, afiș). Clientul alege serviciul, ziua și ora. Tu vezi programările în calendar; confirmările și reminder-ele pleacă automat, după setări și plan.",
  },
  {
    question: "Ce este Marketing AI pe Frizeo?",
    answer:
      "Marketing AI îți scrie postările pentru salon: postări, o lucrare, un serviciu, locurile libere din program și ocazii de sezon, cu linkul tău de programări. Este inclus în planuri, cu limite zilnice (Free 3, Pro 20, Pro+ 50; pe trial până la 50). Nu publică singur pe rețele și nu e un pachet separat de social media.",
  },
  {
    question: "Frizeo facturează în România?",
    answer: `Da. Operatorul este ${LEGAL_COMPANY.name} (CUI ${LEGAL_COMPANY.cui}), cu facturare fiscală în România. Contact: ${LEGAL_COMPANY.email}, telefon și WhatsApp Business ${LEGAL_COMPANY.phone}.`,
  },
  {
    question: "Cum pot contacta Frizeo?",
    answer: `Suport: ${LEGAL_COMPANY.email}. Abonamente: ${LEGAL_COMPANY.billingEmail}. Telefon și WhatsApp Business: ${LEGAL_COMPANY.phone}.`,
  },
];
