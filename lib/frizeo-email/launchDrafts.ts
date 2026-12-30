import type { MarketingEmailContent } from "./types";
import { commercial } from "../billing/commercial";

// Platform copy only. Never enqueue on import or include in salon automations.
export function launchDrafts(): MarketingEmailContent[] {
  return [
    ["Frizeo 3.0 · Programări gratuite și nelimitate", "Distribuie linkul salonului. Clienții aleg serviciul și ora, iar programările ajung în agenda echipei fără plafon lunar."],
    ["Ce alegi pentru salonul tău, Free sau Pro?", `Free include până la ${commercial.freeSeats} frizeri pentru saloanele noi. Pro pornește de la ${commercial.base} lei lunar și adaugă ${commercial.extra} lei pentru fiecare frizer în plus. Verifică estimarea în pagina de prețuri.`],
    ["Activează pachetul de bun venit", `Verifică eligibilitatea în contul salonului. Creditele promoționale sunt valabile ${commercial.welcome.days} de zile după activare. Pornești separat demonstrația rapoartelor când ești pregătit.`],
    ["Mai este actual programul salonului?", "Înainte să redistribui linkul, verifică orele de lucru, serviciile și zilele libere. Deschide apoi pagina salonului ca să vezi intervalele disponibile."],
    ["Finalizează configurarea salonului", "Adaugă un serviciu cu durată și preț, apoi stabilește programul de lucru. Verifică în previzualizare ce va vedea primul client."],
    ["Sold epuizat pentru un serviciu", "Verifică secțiunea Solduri și consumabile pentru a identifica serviciul afectat. Programările online rămân disponibile."],
    ["Ce primește echipa prin Pro?", "Compară activitatea frizerilor în rapoartele individuale și pregătește texte pentru promovarea salonului cu Marketing AI. Cotele lunare sunt comune întregului salon."],
  ].map(([subject, body_text]) => ({
    subject, heading: subject, preview_text: body_text.slice(0, 90), body_text,
    image_url: null, cta_text: null, cta_url: null, footer_text: "Echipa Frizeo",
  }));
}
