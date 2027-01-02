import type { MarketingEmailContent } from "./types";
import { commercial } from "../billing/commercial";
import { getAppUrl } from "../app/getAppUrl";

// Platform copy only. Never enqueue on import or include in salon automations.
export function launchDrafts(): MarketingEmailContent[] {
  const APP = getAppUrl();
  return [
    {
      subject: "Noul Frizeo pentru salonul tău abonat",
      heading: "Beneficiile contractate rămân ale tale",
      preview_text: "Noul Frizeo adaugă marketplace și recenzii. Contractul tău nu se schimbă.",
      body_text:
        "Salut, {{first_name}}!\n\nNoul Frizeo este disponibil. Programările rămân nelimitate, iar clienții te pot găsi în marketplace și pot lăsa recenzii după vizită.\n\nAbonamentul tău actual își păstrează beneficiile contractate, inclusiv SMS-ul acolo unde a fost inclus. Nu trebuie să treci pe oferta nouă ca să continui.\n\nPe oferta nouă, SMS-ul și WhatsApp-ul pentru salon nu sunt încă disponibile. Reminder-ele pe email rămân incluse.\n\nVezi noutățile: " +
        APP +
        "/pricing",
      image_url: null,
      cta_text: "Vezi prețurile",
      cta_url: APP + "/pricing",
      footer_text: "Echipa Frizeo · beneficiile contractate rămân neschimbate.",
    },
    {
      subject: "Programări gratuite și nelimitate pe Free",
      heading: "Free rămâne gratuit, fără plafon de programări",
      preview_text: "Distribuie linkul, apari în marketplace și cere recenzii.",
      body_text:
        "Salut, {{first_name}}!\n\nPe Free ai programări gratuite și nelimitate, până la " +
        commercial.freeSeats +
        " frizeri. Clienții aleg serviciul și ora, iar tu vezi totul în agendă.\n\nPoți apărea în marketplace și poți cere recenzii după programările finalizate. Reminder-ele merg pe email.\n\nDacă vrei Marketing AI, Asistent AI, Frizeo Email, statistici avansate și automatizări, Pro pornește de la " +
        commercial.base +
        " lei pe lună, cu primul frizer inclus, apoi " +
        commercial.extra +
        " lei pentru fiecare frizer în plus.\n\nSMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.\n\nMarketplace: " +
        APP +
        "/frizerii",
      image_url: null,
      cta_text: "Deschide dashboard-ul",
      cta_url: APP + "/admin/dashboard",
      footer_text: "Echipa Frizeo · Free include programări nelimitate.",
    },
    {
      subject: "Revino în Frizeo. Agenda te așteaptă",
      heading: "Poți relua programările de unde ai rămas",
      preview_text: "Programări nelimitate, marketplace și recenzii, fără să refaci tot setup-ul.",
      body_text:
        "Salut, {{first_name}}!\n\nNu te-am mai văzut de curând în Frizeo. Contul și configurarea rămân ale tale.\n\nPoți redistribui linkul de programări, poți apărea în marketplace și poți cere recenzii. Pe Free, programările sunt gratuite și nelimitate.\n\nDacă vrei uneltele Pro, prețul pornește de la " +
        commercial.base +
        " lei pe lună. Abonații existenți își păstrează beneficiile contractate.\n\nSMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.\n\nIntră în cont: " +
        APP +
        "/admin/dashboard",
      image_url: null,
      cta_text: "Revino în Frizeo",
      cta_url: APP + "/admin/dashboard",
      footer_text: "Echipa Frizeo · poți reveni oricând.",
    },
  ];
}
