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

export default function Footer() {
  const companyLine = companyFooterLine();

  return (
    <footer className="border-t border-gray-200 bg-white mt-0">
      <div className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-10 text-sm text-gray-600">
        <div>
          <p className="font-semibold text-black mb-4">Frizeo</p>
          <p>
            Clienții te găsesc mai ușor, se programează online, iar tu nu mai
            răspunzi la telefon în timp ce tunzi.
          </p>
        </div>

        <div>
          <p className="font-semibold text-black mb-4">Produs</p>
          <ul className="space-y-2">
            <li>
              <Link href="/#cum-functioneaza" className="hover:text-black">
                Cum funcționează
              </Link>
            </li>
            <li>
              <Link href="/faq" className="hover:text-black">
                Întrebări frecvente
              </Link>
            </li>
            <li>
              <Link href="/marketing-ai" className="hover:text-black">
                Marketing AI
              </Link>
            </li>
            <li>
              <Link href="/programari-online-frizerie" className="hover:text-black">
                Programări online
              </Link>
            </li>
            <li>
              <Link href="/ghid" className="hover:text-black">
                Ghiduri
              </Link>
            </li>
            <li>
              <Link href="/frizerii" className="hover:text-black">
                Frizerii pe oraș
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-black">
                Prețuri
              </Link>
            </li>
            <li>
              <Link href="/signup" className="hover:text-black">
                Creează cont
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-black">
                Autentificare
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-semibold text-black mb-4">Legal</p>
          <ul className="space-y-2">
            <li>
              <Link href="/privacy" className="hover:text-black">
                Politica de confidențialitate
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-black">
                Termeni și condiții
              </Link>
            </li>
            <li>
              <Link href="/google-calendar-data" className="hover:text-black">
                Date Google Calendar
              </Link>
            </li>
            <li>
              <Link href="/cookies" className="hover:text-black">
                Politica cookies
              </Link>
            </li>
            <li>
              <Link href="/stergere-date" className="hover:text-black">
                Ștergerea datelor din integrări
              </Link>
            </li>
            {phase1Enabled() ? (
              <>
                <li>
                  <Link href="/stergere-cont" className="hover:text-black">
                    Ștergerea contului și a datelor
                  </Link>
                </li>
                <li>
                  <Link href="/anulare-rambursare" className="hover:text-black">
                    Anulare, avans și rambursare
                  </Link>
                </li>
              </>
            ) : null}
            <li>
              <Link href="/dpa" className="hover:text-black">
                Acord de prelucrare
              </Link>
            </li>
            <li>
              <CookiePreferencesButton />
            </li>
            <li>
              <a
                href={LEGAL_LINKS.anpc}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-black"
              >
                ANPC
              </a>
            </li>
            <li>
              <a
                href={LEGAL_LINKS.sol}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-black"
              >
                Soluționare online (SOL)
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-semibold text-black mb-4">Contact</p>
          <ul className="space-y-2">
            <li>
              <Link href="/contact" className="hover:text-black">
                Pagina de contact
              </Link>
            </li>
            <li>
              <a
                href={`mailto:${LEGAL_COMPANY.email}`}
                className="hover:text-black"
              >
                {LEGAL_COMPANY.email}
              </a>
            </li>
            <li>
              <a href={companyTelHref()} className="hover:text-black">
                {LEGAL_COMPANY.phone}
              </a>
            </li>
            <li>
              <a
                href={companyWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-black"
              >
                WhatsApp Business
              </a>
            </li>
            <li>România</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-200 py-6 px-6 text-center text-xs text-gray-500 space-y-2">
        {companyLine && <p>{companyLine}</p>}
        <p>
          © {new Date().getFullYear()} Frizeo. Toate drepturile rezervate.
        </p>
      </div>
    </footer>
  );
}
