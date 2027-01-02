import Link from "next/link";
import {
  companyFooterLine,
  companyTelHref,
  companyWhatsAppUrl,
  LEGAL_COMPANY,
  LEGAL_LINKS,
} from "@/lib/legal/company";
import CookiePreferencesButton from "./CookiePreferencesButton";
import { phase1Enabled } from "@/lib/billing/phase1";

/** Footer minimal pentru paginile publice de programări — fără signup/login. */
export default function BookingFooter() {
  const companyLine = companyFooterLine();

  return (
    <footer className="border-t border-frz-line bg-frz-fog mt-24">
      <div className="max-w-6xl mx-auto px-6 py-10 grid md:grid-cols-2 gap-8 text-sm text-frz-muted">
        <div>
          <p className="font-semibold text-frz-ink mb-4">Legal</p>
          <ul className="space-y-2">
            <li>
              <Link href="/privacy" className="hover:text-frz-ink">
                Politica de confidențialitate
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-frz-ink">
                Termeni și condiții
              </Link>
            </li>
            <li>
              <Link href="/cookies" className="hover:text-frz-ink">
                Politica cookies
              </Link>
            </li>
            <li>
              <Link href="/stergere-date" className="hover:text-frz-ink">
                Ștergerea datelor din integrări
              </Link>
            </li>
            {phase1Enabled() ? (
              <>
                <li>
                  <Link href="/stergere-cont" className="hover:text-frz-ink">
                    Ștergerea contului și a datelor
                  </Link>
                </li>
                <li>
                  <Link href="/anulare-rambursare" className="hover:text-frz-ink">
                    Anulare, avans și rambursare
                  </Link>
                </li>
                <li>
                  <Link href="/dpa" className="hover:text-frz-ink">
                    Acord de prelucrare
                  </Link>
                </li>
              </>
            ) : null}
            <li>
              <CookiePreferencesButton />
            </li>
            <li>
              <a
                href={LEGAL_LINKS.anpc}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-frz-ink"
              >
                ANPC
              </a>
            </li>
            <li>
              <a
                href={LEGAL_LINKS.sol}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-frz-ink"
              >
                Soluționare online (SOL)
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-semibold text-frz-ink mb-4">Contact</p>
          <ul className="space-y-2">
            <li>
              <Link href="/contact" className="hover:text-frz-ink">
                Pagina de contact
              </Link>
            </li>
            <li>
              <a
                href={`mailto:${LEGAL_COMPANY.email}`}
                className="hover:text-frz-ink"
              >
                {LEGAL_COMPANY.email}
              </a>
            </li>
            <li>
              <a href={companyTelHref()} className="hover:text-frz-ink">
                {LEGAL_COMPANY.phone}
              </a>
            </li>
            <li>
              <a
                href={companyWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-frz-ink"
              >
                WhatsApp Business
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-frz-line py-6 px-6 text-center text-xs text-frz-muted space-y-2">
        {companyLine && <p>{companyLine}</p>}
        <p>
          © {new Date().getFullYear()} Frizeo. Toate drepturile rezervate.
        </p>
      </div>
    </footer>
  );
}
