"use client";

import { useState } from "react";
import { commercial, quotePro } from "@/lib/billing/commercial";

export default function ProEstimate() {
  const [value, setValue] = useState("1");
  const seats = Number(value);
  const quote = Number.isSafeInteger(seats) && seats >= 1 && seats <= 99999 ? quotePro(seats) : null;
  const welcome = commercial.welcome;
  return <section className="space-y-4 rounded-xl border border-frz-line bg-frz-card p-5">
    <h2 className="text-xl font-semibold">Programări online gratuite și nelimitate</h2>
    <p>Simulare pentru noua ofertă. Calculele nu schimbă abonamentul salonului.</p>
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <h3 className="font-semibold">Free · 0 lei/lună</h3>
        <p>Până la {commercial.freeSeats} frizeri pentru saloanele noi. Include agenda, clienții, recenziile și statisticile de bază.</p>
        <p className="mt-3">Welcome Pack propus, o singură dată după verificarea eligibilității. Ai {welcome.days} de zile pentru {welcome.sms} SMS, {welcome.marketing_ai} generări, {welcome.assistant} solicitări AI, {welcome.email} emailuri și {welcome.whatsapp} mesaje WhatsApp în simulare. Demo separat de {welcome.reportDays} zile pentru rapoarte.</p>
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold">Pro · {commercial.base} lei + {commercial.extra} lei pentru fiecare frizer suplimentar</h3>
        <label>Frizeri activi <input type="number" min="1" max="99999" value={value}
          onChange={event => setValue(event.target.value)} className="w-24 rounded border bg-transparent p-2" /></label>
        <div aria-live="polite">{quote ? <>
          <strong className="text-2xl">{quote.amount} lei/lună</strong>
          <p>Pe salon, lunar · {quote.marketing_ai} generări Marketing AI, {quote.assistant} solicitări Asistent AI, {quote.email} emailuri, {quote.whatsapp} mesaje WhatsApp în simulare. SMS separat.</p>
          <p>Include rapoarte avansate și până la {commercial.automations} automatizări active. Procesarea plăților poate implica taxe separate.</p>
        </> : "Introdu un număr întreg între 1 și 99.999 pentru simulare."}</div>
      </div>
    </div>
  </section>;
}
