import Link from "next/link";
import JsonLd from "@/app/components/JsonLd";
import {
  companyTelHref,
  companyWhatsAppUrl,
  LEGAL_COMPANY,
} from "@/lib/legal/company";
import { commercial } from "@/lib/billing/commercial";
import { phase1Enabled } from "@/lib/billing/phase1";
import { breadcrumbJsonLd, contactPageJsonLd } from "@/lib/site/jsonLd";
import { createPageMetadata } from "@/lib/site/pageMetadata";

export const metadata = createPageMetadata({
  title: "Contact",
  description: phase1Enabled()
    ? `Contactează echipa Frizeo pe telefon, WhatsApp Business (${LEGAL_COMPANY.phone}) sau email pentru suport, cont și planurile Free și Pro.`
    : `Contactează echipa Frizeo pe telefon, WhatsApp Business (${LEGAL_COMPANY.phone}) sau email pentru suport, cont și planuri Pro, Pro+ și Custom.`,
  path: "/contact",
  keywords: [
    "contact frizeo",
    "suport programări frizerie",
    "whatsapp frizeo",
    "telefon frizeo",
  ],
});

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={contactPageJsonLd()}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Acasă", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
    <main className="bg-white text-gray-900">
      <section className="px-6 py-20 max-w-2xl mx-auto">
        <h1 className="text-4xl font-semibold mb-4">Contact</h1>
        <p className="text-gray-600 mb-10">
          Suntem aici pentru întrebări despre platformă, planuri sau contul
          tău. Frizeo este destinat frizeriilor și saloanelor din România.
        </p>

        <div className="space-y-6">
          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="font-semibold mb-1">Telefon & WhatsApp Business</h2>
            <p className="text-sm text-gray-600 mb-3">
              Sună sau scrie-ne pe WhatsApp. Numărul aparține Frizeo.
            </p>
            <a
              href={companyTelHref()}
              className="text-black font-medium hover:underline"
            >
              {LEGAL_COMPANY.phone}
            </a>
            <div className="mt-3">
              <a
                href={companyWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="text-black font-medium hover:underline"
              >
                Deschide WhatsApp
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="font-semibold mb-1">Suport general</h2>
            <p className="text-sm text-gray-600 mb-3">
              Întrebări tehnice, cont, programări.
            </p>
            <a
              href={`mailto:${LEGAL_COMPANY.email}`}
              className="text-black font-medium hover:underline"
            >
              {LEGAL_COMPANY.email}
            </a>
          </div>

          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="font-semibold mb-1">{phase1Enabled() ? "Abonamente" : "Abonamente & Custom"}</h2>
            <p className="text-sm text-gray-600 mb-3">
              {phase1Enabled()
                ? `Free, Pro ${commercial.base} lei/lună și ${commercial.extra} lei pentru fiecare frizer suplimentar. Abonații existenți își păstrează beneficiile contractate.`
                : "Upgrade Pro / Pro+ sau plan personalizat (4+ frizeri)."}
            </p>
            <a
              href={`mailto:${LEGAL_COMPANY.billingEmail}`}
              className="text-black font-medium hover:underline"
            >
              {LEGAL_COMPANY.billingEmail}
            </a>
          </div>

          <div className="rounded-2xl border border-gray-200 p-6">
            <h2 className="font-semibold mb-1">Confidențialitate (GDPR)</h2>
            <p className="text-sm text-gray-600 mb-3">
              Solicitări acces, ștergere sau rectificare date.
            </p>
            <a
              href={`mailto:${LEGAL_COMPANY.privacyEmail}`}
              className="text-black font-medium hover:underline"
            >
              {LEGAL_COMPANY.privacyEmail}
            </a>
          </div>
        </div>

        <p className="text-sm text-gray-500 mt-10">
          Răspundem de obicei în 1–2 zile lucrătoare. Documente legale:{" "}
          <Link href="/privacy" className="underline hover:text-black">
            Confidențialitate
          </Link>
          ,{" "}
          <Link href="/terms" className="underline hover:text-black">
            Termeni
          </Link>
          .
        </p>
      </section>
    </main>
    </>
  );
}
