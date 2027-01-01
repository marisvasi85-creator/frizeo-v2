import LegalPageLayout from "@/app/components/LegalPageLayout";
import LegalReviewNote from "@/app/components/LegalReviewNote";
import { LEGAL_COMPANY, legalUpdatedLabel } from "@/lib/legal/company";
import { phase1Enabled } from "@/lib/billing/phase1";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { notFound } from "next/navigation";

export const metadata = createPageMetadata({
  title: "Ștergerea contului și a datelor",
  description:
    "Cum ceri ștergerea contului Frizeo, ce se întâmplă în cele 7 zile de grație și ce date rămân.",
  path: "/stergere-cont",
});

export default function AccountDeletionPage() {
  if (!phase1Enabled()) notFound();
  const c = LEGAL_COMPANY;

  return (
    <LegalPageLayout title="Ștergerea contului și a datelor" path="/stergere-cont">
      <LegalReviewNote />
      <p className="text-sm text-gray-500 mb-8">
        Ultima actualizare: {legalUpdatedLabel()}
      </p>

      <h2>1. Cine poate cere ștergerea</h2>
      <p>
        Titularul unui cont Frizeo poate cere ștergerea contului din aplicație,
        din secțiunea Cont. Cererea poate fi trimisă și la{" "}
        <a href={`mailto:${c.privacyEmail}`}>{c.privacyEmail}</a>.
      </p>
      <p>
        Clientul unui salon cere ștergerea datelor de programare mai întâi
        salonului, pentru că salonul este operatorul acelor date. Dacă cererea
        ajunge la Frizeo, Frizeo o transmite salonului și îl ajută cu datele pe
        care le deține.
      </p>

      <h2>2. Cele 7 zile de grație</h2>
      <ul>
        <li>După cerere urmează 7 zile de grație.</li>
        <li>
          În aceste zile contul rămâne funcțional. Programările publice nu se
          blochează doar pentru că există o cerere în așteptare.
        </li>
        <li>Cererea poate fi anulată în perioada de grație, din Cont.</li>
      </ul>

      <h2>3. Ce se întâmplă la finalizare</h2>
      <ul>
        <li>
          Frizeo revocă accesul Google Calendar al acelui utilizator și șterge
          tokenurile păstrate de Frizeo. Evenimentele deja create în Google
          Calendar nu sunt șterse de Frizeo.
        </li>
        <li>
          Programările viitoare active ale frizerului care pleacă sunt anulate.
          Clienții sunt anunțați prin notificările tranzacționale existente.
          Programările nu se șterg din baza de date.
        </li>
        <li>
          Profilul frizerului este anonimizat și dezactivat. Contul de
          autentificare este șters.
        </li>
        <li>
          Dacă utilizatorul este owner și salonul mai are membri, finalizarea
          așteaptă transferul ownership-ului. Frizeo nu promovează automat un
          alt membru.
        </li>
        <li>
          Dacă utilizatorul este ultimul membru, salonul rămâne în evidență, nu
          mai este listat public și nu mai primește programări noi. Un abonament
          Stripe activ se oprește numai dacă nu mai rămân membri.
        </li>
      </ul>

      <h2>4. Ce nu se șterge odată cu contul</h2>
      <ul>
        <li>
          Facturile și evidențele de plată rămân, pentru obligațiile legale.
        </li>
        <li>
          Integrările Meta, TikTok și Google Business Profile aparțin salonului.
          Ștergerea unui utilizator nu le deconectează. Deconectarea se face din
          Integrări, după pagina{" "}
          <a href="/stergere-date">Ștergerea datelor din integrări</a>.
        </li>
        <li>
          Programările rămân în evidența salonului. Ștergerea lor se cere de
          salon, după <a href="/dpa">acordul de prelucrare</a>.
        </li>
      </ul>

      <h2>5. Drepturi și contact</h2>
      <p>
        Celelalte drepturi sunt descrise în{" "}
        <a href="/privacy">Politica de confidențialitate</a>. Autoritatea de
        supraveghere este{" "}
        <a
          href="https://www.dataprotection.ro"
          target="_blank"
          rel="noopener noreferrer"
        >
          ANSPDCP
        </a>
        .
      </p>
      <p>
        <a href={`mailto:${c.privacyEmail}`}>{c.privacyEmail}</a>
      </p>
    </LegalPageLayout>
  );
}
