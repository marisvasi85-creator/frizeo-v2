import Link from "next/link";
import LegalPageLayout from "@/app/components/LegalPageLayout";
import { LEGAL_COMPANY as company } from "@/lib/legal/company";
import { createPageMetadata } from "@/lib/site/pageMetadata";

export const metadata = createPageMetadata({
  title: "Ștergerea datelor personale",
  description: "Cum ceri ștergerea datelor din Frizeo și din pilotul WhatsApp Business, inclusiv fără cont.",
  path: "/data-deletion",
});

export default function DataDeletionPage() {
  const email = company.privacyEmail;
  return (
    <LegalPageLayout title="Ștergerea datelor personale" path="/data-deletion">
      <p>Actualizat la 26 decembrie 2026 · {company.name}</p>
      <p>
        Poți trimite o cerere chiar dacă nu ai cont Frizeo sau nu mai ai acces la el.
        Scrie la <a href={`mailto:${email}?subject=Stergere%20date%20Frizeo`}>{email}</a>{" "}
        cu subiectul „Ștergere date Frizeo”.
      </p>
      <h2>Ce să incluzi</h2>
      <ol>
        <li>Precizează salonul și dacă ești client, frizer sau administrator.</li>
        <li>Indică adresa de cont sau numărul folosit la programare. Dacă este util, adaugă data aproximativă.</li>
        <li>Spune ce dorești să ștergem, de exemplu datele conexiunii WhatsApp Business, istoricul notificărilor sau contul Frizeo.</li>
      </ol>
      <p>
        Nu trimite parole, coduri de acces, tokenuri Meta, date de card sau copii de acte.
        Dacă avem îndoieli întemeiate privind identitatea sau dreptul de a reprezenta salonul,
        îți vom cere doar informațiile necesare verificării.
      </p>
      <h2>Dacă ai făcut o programare</h2>
      <p>
        Pentru datele pe care salonul le gestionează ca operator, adresează-te direct salonului.
        Dacă ne scrii nouă, îl ajutăm să soluționeze cererea. Pentru datele pe care Frizeo le
        gestionează ca operator, îți răspundem direct.
      </p>
      <p>
        În pilotul WhatsApp, retrage acordul pe pagina de confirmare a programării sau răspunde
        cu <strong>STOP</strong> la numărul salonului. După procesare, STOP blochează mesajele
        viitoare de la acel expeditor în pilot. Poți contacta și salonul. Retragerea nu anulează
        programarea și nu șterge mesajele deja livrate.
      </p>
      <h2>Dacă administrezi salonul</h2>
      <p>
        În pilot, deschide Notificări → WhatsApp Business → Oprește notificările, apoi
        „Deconectează local”. Dacă există livrări neclarificate, contactează-ne pentru
        reconciliere. Revocă separat accesul Frizeo Messaging App din setările Meta
        ale afacerii. Pentru ștergerea istoricului trimite și cererea prin email.
      </p>
      <p>
        Pentru contul personal poți folosi și opțiunea de ștergere din Cont. Ai șapte zile
        să anulezi această operațiune. Datele salonului au un regim separat.
        Vezi <Link href="/stergere-date">instrucțiunile pentru celelalte integrări</Link>.
      </p>
      <h2>Ce se întâmplă cu cererea</h2>
      <p>
        Verificăm datele asociate, inclusiv identificatorii Meta, autorizările, consimțământul
        și evidențele de livrare. Ștergem sau anonimizăm datele pentru care nu mai există
        un temei de păstrare. Putem păstra evidențe minime pentru respectarea opoziției,
        obligații legale sau apărarea unui drept, în măsura necesară. Îți explicăm eventualele
        excepții. Frizeo nu poate șterge direct mesajele de pe telefoane sau datele
        gestionate independent de Meta.
      </p>
      <p>
        Pentru cererile adresate Frizeo ca operator răspundem fără întârzieri nejustificate,
        în cel mult o lună de la primire. Dacă volumul sau complexitatea cererilor impune
        o prelungire de cel mult două luni, te informăm în prima lună și explicăm motivul.
        Poți cere stadiul răspunzând la același email. Poți sesiza{" "}
        <a href="https://www.dataprotection.ro/">ANSPDCP</a> sau instanța competentă.
      </p>
      <section lang="en">
        <h2>Data deletion instructions</h2>
        <p>
          Email <a href={`mailto:${email}`}>{email}</a> with the subject “Frizeo data deletion”.
          Identify the salon, your account email or booking phone number and the records you
          want removed. No login is required. Never send passwords or access tokens.
          Disconnecting WhatsApp and withdrawing consent do not erase historical records.
          We verify requests and explain any legally required retention.
        </p>
      </section>
      <p><Link href="/privacy">Confidențialitate</Link> · <Link href="/terms">Termeni și condiții</Link></p>
    </LegalPageLayout>
  );
}
