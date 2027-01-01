import LegalPageLayout from "@/app/components/LegalPageLayout";
import CookiePreferencesButton from "@/app/components/CookiePreferencesButton";
import LegalReviewNote from "@/app/components/LegalReviewNote";
import { LEGAL_COMPANY, legalUpdatedLabel } from "@/lib/legal/company";
import { isIsolatedStaging, phase1Enabled } from "@/lib/billing/phase1";
import { createPageMetadata } from "@/lib/site/pageMetadata";

export const metadata = createPageMetadata({
  title: "Politica cookies",
  description:
    "Ce cookie-uri și stocare locală folosește Frizeo, inclusiv sesiune, Stripe Checkout și redirecționările OAuth.",
  path: "/cookies",
});

export default function CookiesPage() {
  const c = LEGAL_COMPANY;

  return (
    <LegalPageLayout title="Politica cookies" path="/cookies">
      <LegalReviewNote />
      <p className="text-sm text-gray-500 mb-8">
        Ultima actualizare: {legalUpdatedLabel()}
      </p>

      <h2>1. Ce sunt cookie-urile</h2>
      <p>
        Cookie-urile sunt fișiere mici stocate în browserul tău. Ne ajută să
        menținem sesiunea de autentificare și funcționarea platformei Frizeo.
      </p>

      <h2>2. Ce cookie-uri folosim</h2>

      <h3>Cookie-uri esențiale</h3>
      <p>
        Necesare pentru login, securitate și păstrarea sesiunii. Fără ele,
        contul nu poate fi folosit. Salonul activ este reținut în cont, nu
        într-un cookie separat.
      </p>
      <ul>
        <li>
          <strong>Sesiune de autentificare</strong> — te menține conectat
        </li>
      </ul>

      <h3>Cookie-uri de analiză (cu consimțământ)</h3>
      <p>
        Pornesc numai dacă alegi analiza:
      </p>
      <ul>
        <li>
          <strong>Google Analytics 4</strong> — statistici de trafic (Google
          Ireland Ltd.). Dacă este configurat Google Tag Manager, el poate
          încărca această măsurare, tot doar după acordul pentru analiză.
        </li>
        <li>
          <strong>Microsoft Clarity</strong> — statistici de utilizare și
          înregistrări de sesiune (Microsoft Corporation)
        </li>
      </ul>

      <h3>Cookie-uri de marketing (cu consimțământ)</h3>
      <p>
        Pornesc numai dacă alegi marketingul:
      </p>
      <ul>
        <li>
          <strong>Meta Pixel</strong> — măsurare conversii din reclame Facebook /
          Instagram (Meta Platforms Ireland Ltd.)
        </li>
        <li>
          <strong>TikTok Pixel</strong> — măsurare conversii din reclame TikTok
          (TikTok Technology Limited)
        </li>
      </ul>
      <p>
        Analiza și marketingul se aleg separat. Butonul Accept le pornește pe
        amândouă. Poți refuza cu „Doar esențiale” — site-ul funcționează normal
        fără ele.
      </p>

      <h2>3. Alegerea salvată în browser</h2>
      <p>
        Bannerul reține în browser acordul pentru analiză și acordul pentru
        marketing. O alegere veche „accepted” înseamnă ambele acorduri. O
        alegere veche „essential” înseamnă niciunul. Nu este un cookie, dar are
        același rol: nu te mai întrebăm la fiecare pagină.
      </p>
      <p>
        Bannerul apare pe paginile publice. Nu apare pe login, resetarea
        parolei, acceptarea unei invitații sau în interiorul contului. Dacă ai
        dat acordul pentru analiză, Clarity poate continua și în cont.
      </p>

      <h2>4. Cum controlezi cookie-urile</h2>
      <ul>
        <li>Poți șterge cookie-urile din setările browserului</li>
        <li>Poți bloca cookie-urile — dar nu vei putea folosi contul admin</li>
        <li>
          Poți schimba preferința din site cu butonul{" "}
          <CookiePreferencesButton label="Preferințe cookies" /> — se deschid
          cele două acorduri, analiză și marketing. Retragerea oprește
          cookie-urile categoriei retrase pentru vizitele următoare.
        </li>
      </ul>

      <h2>5. Cookie-uri terțe — conectări OAuth</h2>
      <p>
        La conectarea Google Calendar (opțional, din Profil), ești
        redirecționat către Google, care poate seta propriile cookie-uri conform
        politicii Google. Frizeo accesează Calendar doar conform{" "}
        <a href="/google-calendar-data">Utilizarea datelor Google Calendar</a>.
      </p>
      <p>
        Conectarea opțională din Integrări te redirecționează către Meta
        (Facebook și Instagram), TikTok sau Google Business Profile. Aceste
        platforme pot seta cookie-uri pe domeniul lor. Ele sunt diferite de
        Meta Pixel și TikTok Pixel, care rămân oprite până la consimțământul
        din banner.
      </p>
      <p>
        Datele primite după autorizare sunt descrise în{" "}
        <a href="/privacy">Politica de confidențialitate</a>. Retragerea
        accesului este descrisă la{" "}
        <a href="/stergere-date">Ștergerea datelor din integrări</a>.
      </p>

      <h2>6. Cookie-uri terțe — Stripe</h2>
      <p>
        La activarea unui plan plătit, ești redirecționat către{" "}
        <strong>Stripe Checkout</strong> (stripe.com). Stripe poate seta
        cookie-uri proprii pe domeniul lor, necesare pentru procesarea plății și
        securitate. Detalii:{" "}
        <a
          href="https://stripe.com/cookie-settings"
          target="_blank"
          rel="noopener noreferrer"
        >
          stripe.com/cookie-settings
        </a>
        .
      </p>
      {phase1Enabled() && isIsolatedStaging() ? (
        <p>
          Pe staging, plata de test a unei programări te redirecționează tot
          către Stripe Checkout, în contul Stripe Connect al salonului. Stripe
          poate seta cookie-uri proprii pe domeniul său. Detaliile plății sunt
          la{" "}
          <a href="/anulare-rambursare">Anulare, avans și rambursare</a>.
        </p>
      ) : null}
      {phase1Enabled() && !isIsolatedStaging() ? (
        <p>
          Plata programării prin Stripe Connect nu este activă pe producție.
          Checkout-ul Stripe rămâne folosit pentru abonamentul salonului.
        </p>
      ) : null}

      <h2>7. Contact</h2>
      <p>
        Întrebări:{" "}
        <a href={`mailto:${c.privacyEmail}`}>{c.privacyEmail}</a>
      </p>
      <p>
        Telefon / WhatsApp Business:{" "}
        <a href={`tel:${c.phoneE164}`}>{c.phone}</a>
      </p>
    </LegalPageLayout>
  );
}
