import LegalPageLayout from "@/app/components/LegalPageLayout";
import LegalReviewNote from "@/app/components/LegalReviewNote";
import { LEGAL_COMPANY, legalUpdatedLabel } from "@/lib/legal/company";
import { isIsolatedStaging, phase1Enabled } from "@/lib/billing/phase1";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { notFound } from "next/navigation";

export const metadata = createPageMetadata({
  title: "Anulare, avans și rambursare",
  description:
    "Cum se anulează o programare Frizeo. Plata prin Stripe Connect rămâne oprită pe producție.",
  path: "/anulare-rambursare",
});

export default function CancellationRefundPage() {
  if (!phase1Enabled()) notFound();
  const c = LEGAL_COMPANY;

  return (
    <LegalPageLayout title="Anulare, avans și rambursare" path="/anulare-rambursare">
      <LegalReviewNote />
      <p className="text-sm text-gray-500 mb-8">
        Ultima actualizare: {legalUpdatedLabel()}
      </p>

      <h2>1. Anularea unei programări</h2>
      <p>
        Clientul poate anula programarea din linkul primit. Salonul poate anula
        din calendar. Anularea eliberează intervalul. Frizeo nu șterge
        programarea din evidența salonului.
      </p>
      <p>
        Anularea abonamentului Frizeo este separată. Ea se face din cont, în
        portalul Stripe, și este descrisă în{" "}
        <a href="/terms">Termeni și condiții</a>.
      </p>

      <h2>2. Avansul și plata programării</h2>
      {isIsolatedStaging() ? (
      <p>
        Pe staging, un salon Pro poate conecta propriul cont Stripe și poate
        cere, pentru un serviciu, un avans fix, un procent sau plata integrală.
        Suma trebuie să fie între 2 lei și prețul serviciului. Plata se face în
        Stripe Test Mode, în contul Stripe Connect al salonului. Nu este o plată
        live și nu este activă pe producție.
      </p>
      ) : (
      <p>
        Pe producție, plata programării de către client prin Stripe Connect nu
        este activă. Programarea se confirmă fără avans și fără plată online
        către salon. Regulile de test de pe staging nu se aplică aici.
      </p>
      )}
      {isIsolatedStaging() ? (
        <>
      <p>
        Intervalul este rezervat 10 minute. Programarea se confirmă numai după
        ce Stripe confirmă plata. Dacă plata nu este confirmată în acest
        interval, rezervarea expiră și programarea în așteptare se anulează.
      </p>
      <p>
        Frizeo nu păstrează numărul complet al cardului. Clientul acceptă
        această politică înainte de plată.
      </p>

      <h2>3. Când se rambursează</h2>
      <ul>
        <li>
          Dacă programarea plătită este anulată, suma încasată se rambursează
          integral în Stripe Test Mode.
        </li>
        <li>
          Dacă plata ajunge după expirarea rezervării sau programarea nu mai
          poate fi confirmată, suma se rambursează integral.
        </li>
        <li>
          Dacă intervalul expiră înainte de plată, nu există o sumă de
          rambursat.
        </li>
      </ul>
      <p>
        Rambursarea este inițiată de Frizeo în contul Stripe al salonului.
        Stripe poate afișa stările: în curs, confirmată sau eșuată. Dacă
        rambursarea eșuează, salonul o poate relua din Plăți și avansuri.
      </p>

      <h2>4. Neprezentarea și reprogramarea</h2>
      <p>
        Neprezentarea nu pornește singură o rambursare. După ce salonul
        înregistrează neprezentarea, ownerul poate rambursa suma din Plăți și
        avansuri.
      </p>
      <p>
        Reprogramarea nu rambursează automat plata deja confirmată. Plata rămâne
        legată de programare.
      </p>
        </>
      ) : (
        <>
      <h2>3. Rambursarea plății de programare</h2>
      <p>
        Cât timp plata programării nu este activă pe producție, nu există o
        sumă încasată de la client pentru programare și nu există o rambursare
        de făcut pentru un avans.
      </p>
        </>
      )}

      <h2>{isIsolatedStaging() ? "5. Contact" : "4. Contact"}</h2>
      <p>
        {isIsolatedStaging()
          ? "Pentru o plată de test care nu se închide, salonul verifică mai întâi Plăți și avansuri. Întrebările pot fi trimise la "
          : "Întrebările despre anularea unei programări pot fi trimise la "}
        <a href={`mailto:${c.email}`}>{c.email}</a>.
      </p>
    </LegalPageLayout>
  );
}
