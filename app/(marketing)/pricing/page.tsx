import Link from "next/link";
import ProEstimate from "@/app/admin/billing/consumables/ProEstimate";
import { consumablesEnabled, topupPacks, WALLET_LABELS, WALLETS } from "@/lib/billing/consumables/config";
import JsonLd from "@/app/components/JsonLd";
import PricingAnalytics from "@/app/components/analytics/PricingAnalytics";
import PricingPlanCta from "@/app/components/analytics/PricingPlanCta";
import { LEGAL_COMPANY } from "@/lib/legal/company";
import { commercial } from "@/lib/billing/commercial";
import { getPricingOffer } from "@/lib/billing/pricingOffer";
import { phase1Enabled } from "@/lib/billing/phase1";
import {
  breadcrumbJsonLd,
  jsonLdGraph,
  pricingSoftwareApplicationJsonLd,
} from "@/lib/site/jsonLd";
import { createPageMetadata } from "@/lib/site/pageMetadata";

function parsePlanPrice(price: string): number | undefined {
  const match = price.match(/(\d+)/);
  return match ? Number(match[1]) : undefined;
}

export const metadata = createPageMetadata({
  title: "Prețuri",
  description: phase1Enabled()
    ? `Free 0 lei, Pro ${commercial.base} lei/lună și ${commercial.extra} lei pentru fiecare frizer suplimentar. Programări nelimitate.`
    : "Compară planurile Frizeo pentru programări online, frizeri independenți și echipe.",
  path: "/pricing",
  keywords: [
    "prețuri frizeo",
    "abonament programări frizerie",
    "plan pro frizerie",
    "marketing ai frizerie",
  ],
});

export default function PricingPage() {
  const pricing = getPricingOffer();
  const phase1 = phase1Enabled();
  const packs = consumablesEnabled() ? topupPacks() : [];
  return (
    <>
      <JsonLd
        data={jsonLdGraph(
          breadcrumbJsonLd([
            { name: "Acasă", path: "/" },
            { name: "Prețuri", path: "/pricing" },
          ]),
          pricingSoftwareApplicationJsonLd()
        )}
      />
      <PricingAnalytics />
      <main className="bg-white text-gray-900">
        <section className="px-6 py-20 max-w-5xl mx-auto text-center">
          <h1 className="text-4xl font-semibold mb-4">{phase1 ? "Free și Pro" : "Prețuri simple"}</h1>
          <p className="text-gray-600 max-w-2xl mx-auto">
            {pricing.trialNote}
          </p>
          <p className="text-gray-700 max-w-2xl mx-auto mt-4 text-sm font-medium">
            {pricing.includedNote}
          </p>
        </section>

        <section className="px-6 pb-16 max-w-6xl mx-auto">
          <div className={`grid gap-6 ${phase1 ? "md:grid-cols-2 max-w-4xl mx-auto" : "md:grid-cols-2 xl:grid-cols-4"}`}>
            {pricing.plans.map((plan) => (
              <div
                key={plan.slug}
                className={`rounded-2xl border p-6 flex flex-col ${
                  plan.highlighted
                    ? "border-black shadow-lg ring-1 ring-black"
                    : "border-gray-200"
                }`}
              >
                {plan.highlighted && (
                  <span className="text-xs font-medium text-white bg-black px-2 py-1 rounded-full self-start mb-3">
                    Recomandat
                  </span>
                )}

                <h2 className="text-xl font-semibold">{plan.name}</h2>

                <div className="mt-4">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  {plan.priceNote && (
                    <span className="text-gray-500 text-sm ml-1">
                      {plan.priceNote}
                    </span>
                  )}
                </div>

                <ul className="mt-6 space-y-2 text-sm text-gray-600 flex-1">
                  <li>👤 {plan.barbers}</li>
                  <li>📅 {plan.bookings}</li>
                  {!phase1 && <li>
                    {plan.sms
                      ? plan.slug === "custom"
                        ? "📱 SMS negociat (inclusiv extins)"
                        : "📱 SMS reminder inclus"
                      : "📱 Fără SMS"}
                  </li>}
                  {phase1 && <li>📱 Reminder-e pe email</li>}
                  {plan.features.map((f) => (
                    <li key={f}>✓ {f}</li>
                  ))}
                </ul>

                <PricingPlanCta
                  href={plan.cta.href}
                  label={plan.cta.label}
                  planName={plan.name}
                  planPrice={parsePlanPrice(plan.price)}
                  trackSelection={
                    plan.slug === "pro" || plan.slug === "pro-plus"
                  }
                  className={`mt-8 block text-center py-3 rounded-xl font-medium transition ${
                    plan.highlighted
                      ? "bg-black text-white hover:bg-gray-800"
                      : "border border-gray-300 hover:bg-gray-50"
                  }`}
                />
              </div>
            ))}
          </div>

          {phase1 && (
            <div className="mt-12 max-w-4xl mx-auto">
              <ProEstimate />
            </div>
          )}

          {packs.length > 0 && (
            <div className="mt-12">
              <h2 className="text-2xl font-semibold text-center">Pachete suplimentare</h2>
              <p className="mt-3 text-center text-sm text-gray-600">
                Marketing AI se poate cumpăra separat. SMS-ul pe oferta nouă nu este încă disponibil. WhatsApp nu este disponibil comercial.
              </p>
              <div className="mt-6 max-w-md mx-auto">
                {WALLETS.filter((wallet) => wallet === "marketing_ai").map((wallet) => (
                  <section key={wallet} className="rounded-xl border p-5">
                    <h3 className="mb-3 font-semibold">{WALLET_LABELS[wallet]}</h3>
                    {packs.filter((pack) => pack.wallet === wallet).map((pack) => (
                      <p className="flex justify-between py-1" key={pack.sku}>
                        <span>{pack.units} credite</span>
                        <strong>{pack.amountMinor / 100} lei</strong>
                      </p>
                    ))}
                  </section>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-sm font-medium text-gray-800 mt-8">
            {phase1 ? "Free fără card" : `${pricing.trialDays} zile gratuit · Fără card · Anulezi oricând`}
          </p>

          <p className="text-center text-sm text-gray-500 mt-6 max-w-2xl mx-auto">
            {phase1
              ? "Abonații existenți își păstrează beneficiile contractate. Pentru întrebări despre abonament: "
              : "Planul Custom se configurează individual — "}
            <a
              href={`mailto:${LEGAL_COMPANY.billingEmail}`}
              className="text-black underline"
            >
              {LEGAL_COMPANY.billingEmail}
            </a>
            {" "}
            sau{" "}
            <a
              href={`tel:${LEGAL_COMPANY.phoneE164}`}
              className="text-black underline"
            >
              {LEGAL_COMPANY.phone}
            </a>
            . Se aplică{" "}
            <Link href="/terms" className="text-black underline">
              Politica de utilizare rezonabilă (Fair Use)
            </Link>
            .
          </p>
        </section>
      </main>
    </>
  );
}
