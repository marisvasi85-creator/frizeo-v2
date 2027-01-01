# META APP REVIEW

Frizeo Messaging 2739556096489113. Business Verification raportată finalizată de owner. Verifică separat în dashboard Tech Provider, Access Verification și Advanced Access pentru accesul la saloane terțe. Testează înainte de aprobare cu rol Meta autorizat și active de test eligibile. Nu presupune că evaluatorul are acces la acestea.
- whatsapp_business_messaging — POST /{phone-id}/messages, dovadă în telefon și webhook. Advanced Access pentru clienți externi.
- whatsapp_business_management — GET /{waba}/phone_numbers și /message_templates, POST /{waba}/subscribed_apps. Advanced Access pentru active externe.
- business_management — colecția Embedded Signup menționează Advanced Access. Verifică cerința configurației curente. Niciun endpoint de portofoliu în pilot. Nu solicita pe baza unui apel artificial.
- public_profile — nu există utilizare de profil sau /me în pilot. Nu cere acces suplimentar.
Verifică politica de confidențialitate, ștergerea datelor, domeniul și instrucțiunile de acces. Creează acces temporar Owner fără Super Admin numai după izolarea datelor demonstrative. Furnizează credențialele în formularul securizat. Testează din sesiune curată și revocă după review.

## Reviewer copy — test assets only
Use the supplied Demo Barber owner account at https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/login and open /admin/notifications. In WhatsApp Cloud API test, check the test sender and template. Frizeo uses whatsapp_business_management to verify the test phone and approved template. It uses whatsapp_business_messaging to request delivery of hello_world to the pre-verified recipient. The demonstration does not connect a salon number. Never enter a personal phone number. The test is limited to one send per 24 hours. An accepted request is not proof of delivery.

Verifică accesul din afara echipei Vercel. Dacă Deployment Protection blochează testul, acordă acces punctual autorizat. Nu dezactiva protecția globală. Nu trimite aplicația până la validarea contului dedicat, rolului Meta, activelor și livrării.

## Ce trebuie demonstrat

Pentru demonstrația de administrare verifică login Owner dedicat, autorizarea reală a WABA, asocierea Phone Number ID și sincronizarea template-ului aprobat. Pentru messaging folosește un telefon autorizat, opt-in nebifat inițial, programare publică fără avans, confirmare automată, recepție pe telefon, status delivered sau read și o singură decontare. Păstrează dovezile în afara repository-ului. Confirmă cerințele efective în dashboard înainte de depunere.

Contul de evaluare trebuie limitat la Demo Barber, fără Super Admin și fără date personale reale vizibile. Verifică istoricul existent înainte de acordarea accesului. Nu expune tokenul de anulare în video. Accesul Meta la active este separat de rolul Frizeo.

Coexistence, notificările suplimentare, onboardingul saloanelor terțe, Gupshup, achizițiile, granturile comerciale și reconcilierea operațională completă nu fac parte din demonstrația minimă pentru un număr de test deja înregistrat. Sunt necesare verificări separate înainte de lansarea comercială.

## Documente pentru evaluatori · Preview

În App Settings → Basic, folosește adresele complete ale deploymentului validat. Pentru User Data Deletion selectează Data Deletion Instructions URL. Pagina HTML nu este un callback POST. Nu înlocui callbackul pentru alte aplicații.

- Privacy Policy URL — https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/privacy
- Terms of Service URL — https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/terms
- Data Deletion Instructions URL — https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/data-deletion

Testează fără sesiune Vercel, pe telefon și în browser, înainte de depunere. Păstrează aliasul stabil pe durata evaluării. Verifică domeniul acceptat de Meta. Nu folosi parole personale și nu publica secrete. Redă acțiunile în video cu subtitrări în engleză, fără a depinde de sunet. Pentru Embedded Signup verifică în dashboard Advanced Access pentru business_management și whatsapp_business_management, distinct de whatsapp_business_messaging. Nu fabrica apeluri pentru indicatori.

Surse consultate la 26 decembrie 2026

- https://developers.facebook.com/docs/app-review/submission-guide/
- https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback
- https://www.postman.com/meta/whatsapp-business-platform/documentation/du6gzjv/embedded-signup
- https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=ro (art. 7, 12, 13 și 17)

Înainte de producție verifică rolurile contractuale, garanțiile transferurilor, intervalele concrete și aplicarea ștergerii în istoricul WhatsApp, inclusiv copiile de rezervă. Nu promite ștergere automată prin simpla deconectare.

## Diferența dintre login și cererea din App Review

La verificarea din 26 decembrie 2026, configurația 1157732910413065 afișa numai whatsapp_business_management și whatsapp_business_messaging. Draftul Not submitted le include și pe business_management și public_profile. Operațiile pilotului nu listează portofolii, nu apelează /me și nu citesc date de profil. Prezintă cele două operații WhatsApp din exemplul oficial. Verifică separat dependențele obligatorii afișate la trimitere. Nu fabrica o demonstrație pentru business_management sau public_profile și nu elimina o permisiune impusă de Meta. Colecția generală Embedded Signup menționează business_management pentru lansare, deci nu deduce din configurația pilotului o scutire universală.

- https://developers.facebook.com/docs/whatsapp/solution-providers/app-review/sample-submission
- https://www.postman.com/meta/whatsapp-business-platform/documentation/du6gzjv/embedded-signup

## Retest după Meta Direct Support · 27 decembrie 2026

În cazul 30919239154331185, conform răspunsului transmis de administrator, Meta a confirmat verificarea business, portofoliul și contul de test active, telefonul conectat și eliminarea restricției interne 131031. Meta consideră că 141006 ar putea avea aceeași cauză. Pentru hello_world către un destinatar verificat de pe numărul de test nu se cere card. Acest lucru nu stabilește condițiile comerciale ulterioare.

În API Testing al aplicației Frizeo Messaging, pe WABA terminată în 9934 și Phone Number ID terminat în 5780, a fost trimis un singur hello_world en_US către destinatarul autorizat terminat în 2181. Evenimentele messages afișate de Meta au același WAMID mascat …BEMjlBQUEA, același expeditor și același destinatar. Orele afișate au fost 13:22:49 sent, 13:22:50 delivered și 13:23:06 read. Mesajul a fost verificat vizual în WhatsApp Web. Niciun debit din salon.

Aceasta este o probă directă Meta. Nu certifică endpointul semnat Frizeo, Embedded Signup sau expedierea din Demo Barber. Verificarea inițială în Preview a identificat un token temporar expirat. Secretul de review a fost actualizat exclusiv pentru branch-ul pilot. După deployment rulează întâi verificarea fără trimitere. Nu reutiliza tokenul temporar ca soluție permanentă.

### Verificare în Preview după rotația tokenului

Frizeo a identificat numărul de test și template-ul aprobat. health_status a păstrat 141006 la WABA și diagnosticele de apeluri SIP 138024/138025. Aceste coduri nu au împiedicat recepția demonstrată direct în Meta. Numai pentru perechea de test verificată și hello_world, pilotul poate prezenta avertismentul de facturare și cere o încercare explicită, păstrând verificările serverului și limita de o încercare în 24 de ore. Orice blocaj suplimentar, inclusiv 131031, oprește încercarea. Nu modifica SIP sau metoda de plată.

Meta afișează messages v27.0 abonat la callbackul Preview și avertismentul Unpublished. În fereastra verificată nu s-a găsit POST în logurile Preview pentru acest callback sau asociere a WAMID în registrul salonului. Nu atribui evenimentele din API Testing endpointului Frizeo. Următoarea fereastră a pilotului la verificare este 27 decembrie 2026, 16:18:56 Europe/Bucharest. Verificarea disponibilității nu rezervă trimiterea.

## 28 decembrie 2026 · Acces și verificări înainte de filmare

Pe aliasul Preview al branch-ului pilot, cererile HTTP fără cookie au returnat 200 pentru /login, /privacy, /terms și /data-deletion. Ruta /admin/notifications a redirecționat cu 307 la /login pe același domeniu. Nu a fost necesară o sesiune Vercel. Această verificare nu validează credențialele unui evaluator. Furnizează numai accesul unui owner QA izolat prin formularul securizat Meta.

Înainte de test, soldul Demo Barber era de 20 de credite și intervalul de 24 h expirase. Verificarea din interfață a detectat tokenul temporar expirat. Acesta a fost reînnoit doar în Preview-ul branch-ului WhatsApp. La orice rotație, repetă verificarea fără trimitere pe deploymentul nou înainte de filmare.

## 28 decembrie 2026 · Trimitere unică din Demo Barber

Preview 570033d, deployment FciDuXAkPnrRXKzU7euPJYtKXfn9. Ore Europe/Bucharest.

- 08:03:22 — verificarea din Frizeo a identificat expeditorul de test și hello_world en_US aprobat. Avertismentul 141006 a rămas vizibil. Excepția se limitează la exemplul gratuit și activele de test verificate.
- 08:04:41 — POST /api/whatsapp în Preview, HTTP 200 al rutei Frizeo, rezultat unknown cu WAMID …RFNDU2QjgA. Cloud API a furnizat un ID. Codul inițial a întâlnit un message_status diferit de accepted. Valoarea brută nu a fost păstrată. Nu deduce că a fost held_for_quality_assessment. Pilotul actualizat diferențiază acest caz cunoscut de alte stări cu ID și dezactivează retrimiterea. Schimbarea a fost testată local, fără un nou mesaj.
- 08:05:41 — Meta API Testing a afișat sent și delivered. La 08:06:05 a afișat read. Toate trei au același sufix WAMID, WABA, Phone Number ID și destinatar verificat …2181. În WhatsApp Web s-a văzut al doilea Hello World la 08:05, distinct de proba directă de ieri.
- 08:07:18 — Supabase Staging a raportat request_count 1 în wa-review, 20 credite disponibile înainte și după, zero înregistrări wa_pilot_messages cu acest sufix. Verificarea după reîncărcare a blocat butonul până pe 29 decembrie la 08:04:47. Nu s-a încercat o a doua trimitere.

Nu s-a găsit POST pe /api/webhooks/whatsapp în logurile filtrate pe aliasul Preview în fereastra testului. Meta avertizează că o aplicație Unpublished primește numai evenimente de test din dashboard. Nu putem atribui cu certitudine absența callbackului acestei limitări. Verifică separat cu un eveniment de test din dashboard, corelând ora cu POST și verificarea semnăturii. Un astfel de eveniment nu validează livrarea reală. Fluxul review-send nu creează o programare sau un mesaj în registrul salonului. Absența unui rând nu dovedește lipsa unei cereri HTTP. Nu activa debitarea, nu publica aplicația și nu relaxa validarea semnăturii.
