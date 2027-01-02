# WhatsApp Business · proiectare și criterii de activare

## Limita implementării curente

Codul pregătește selecția expeditorului, politica de canal, verificarea unei dovezi de conectare, normalizarea statusurilor semnate și operațiile ledger. Nu există rută publică nouă, token stocat, expediere, webhook înregistrat sau worker activ. Pagina Notificări afișează starea de pregătire numai pe staging. Datele de mai jos reprezintă schema de implementat înaintea conectării reale.

## Conectare

Ownerul autentificat deschide Embedded Signup din Notificări. Serverul leagă sesiunea de tenant, user, nonce aleator, callback aprobat și expirare scurtă. Consumă nonce-ul atomic o singură dată. Frizeo Messaging App schimbă codul pe server și verifică prin Graph accesul la WABA și apartenența Phone Number ID. Rezultatul browserului nu constituie dovadă. Nu accepta un număr WhatsApp personal ca expeditor gata de utilizare. Oferă Coexistence numai când fluxul oficial confirmă eligibilitatea. Nu iniția migrarea unui număr fără acord.

Păstrează tokenurile criptate într-un seif cu revocare și rotație. Expeditorul are doar o referință opacă. Marchează pending până la verificarea numărului, abonarea WABA și confirmarea stării. La deconectare oprește imediat ieșirile, revocă accesul și păstrează asocierea istorică pentru reconciliere. Transferul frizerului nu transferă numărul salonului.

## Persistență și separare

- Expeditori cu tenant_id, barber_id opțional, WABA ID, Phone Number ID, stare, versiune și referință la credential. Index unic parțial pentru principal activ per salon și unicitate globală pentru Phone Number ID conectat. Nu permite două tenanturi pe același WABA în prima versiune. Validează apartenența frizerului prin cheie compusă. Ulterior caută întâi expeditorul frizerului programat, apoi principalul aceluiași tenant.
- Template-uri per tenant, WABA, eveniment, limbă și versiune. Sincronizează starea Meta. Permite numai Utility aprobat pentru confirmare, reminder, anulare și reprogramare. Fără promovări sau solicitări de recenzii.
- Acord explicit și separat per salon, destinatar și canal, cu text versionat, sursă, dată și retragere. Retragerea anulează joburile în așteptare. Nu presupune acord SMS din acordul WhatsApp.
- Outbox cu tenant, programare, tip, versiune sau interval reminder, expeditor și referință destinatar. Persistă cheia operației înainte de rezervare. Index unic pe tenant și cheie, respectiv expeditor și ID mesaj. Inbox deduplicat pe expeditor, mesaj și status. Pentru toate tabelele folosește RLS, indecși după tenant, acces minim, scrieri server-side și teste negative cross-tenant. Nu salva tokenuri sau conținutul mesajelor în loguri.

## Livrare și bani

Reîncarcă programarea, starea, canalul și acordul înainte de trimitere. Folosește entitlements pentru acces și ledgerul per tenant pentru rezervare. Un mesaj acceptat rămâne rezervat. delivered sau read decontează o dată, failed definitiv eliberează. Timeout-ul rămâne incert, fără retrimitere sau fallback automat. Confirmările contradictorii intră în revizuire. Verifică semnătura corpului brut înainte de parsare. Rezolvă tenantul după perechea WABA și Phone Number ID și verifică ID-ul mesajului. Aplică tranziția sub blocare și păstrează inboxul până la reconcilierea ledgerului. Nu expune endpointul înainte de challenge, deduplicare și persistență.

Dacă livrarea nu a pornit sau a eșuat definitiv, preferă emailul permis, apoi SMS permis cu rezervarea segmentelor reale. Nu dubla notificările deja programate. Această prioritate este o ipoteză operațională. Păstrează logica existentă de booking inclusiv când nu există sold.

Super Admin trebuie să compare rezervările, livrările, costurile furnizorului și diferențele per tenant, categorie și monedă. Stripe Billing rămâne separat de Connect. Welcome Pack, abonamentele, granturile și top-up-urile WhatsApp sunt oprite. Orice reluare cere tarife versionate, buget, reconciliere verificată, migrare explicită și aprobare comercială.

## Evaluarea partenerului

Solicită Gupshup confirmări pentru aplicația Meta proprie, Multi-Partner Solution, Coexistence în România, proprietatea și portabilitatea WABA, facturarea centrală și export de cost per număr. Compară costurile la 1, 10 și 50 de saloane, inclusiv minime, depozit, taxe fixe per număr, adaos, curs, TVA și ieșirea din contract. Niciun tarif necunoscut nu devine zero.

Referințe pentru validarea tehnică și comercială: https://developers.facebook.com/docs/development/release/tech-providers și https://docs.gupshup.io/docs/overview.
