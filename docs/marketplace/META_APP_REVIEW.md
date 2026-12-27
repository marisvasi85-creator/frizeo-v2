# META APP REVIEW

Frizeo Messaging 2739556096489113. Business Verification raportată finalizată de owner. Verifică separat în dashboard Tech Provider, Access Verification și Advanced Access pentru accesul la saloane terțe. Testează înainte de aprobare cu rol Meta autorizat și active de test eligibile. Nu presupune că evaluatorul are acces la acestea.
- whatsapp_business_messaging — POST /{phone-id}/messages, dovadă în telefon și webhook. Advanced Access pentru clienți externi.
- whatsapp_business_management — GET /{waba}/phone_numbers și /message_templates, POST /{waba}/subscribed_apps. Advanced Access pentru active externe.
- business_management — colecția Embedded Signup menționează Advanced Access. Verifică cerința configurației curente. Niciun endpoint de portofoliu în pilot. Nu solicita pe baza unui apel artificial.
- public_profile — nu există utilizare de profil sau /me în pilot. Nu cere acces suplimentar.
Verifică politica de confidențialitate, ștergerea datelor, domeniul și instrucțiunile de acces. Creează acces temporar Owner fără Super Admin numai după izolarea datelor demonstrative. Furnizează credențialele în formularul securizat. Testează din sesiune curată și revocă după review.

## Reviewer copy — use only after successful validation
Frizeo uses whatsapp_business_management to verify the phone number authorized by the salon owner, subscribe the app to its business account and retrieve transactional template approval statuses.
Frizeo uses whatsapp_business_messaging to deliver appointment notifications from the salon's own number to customers who explicitly opt in.
Sign in at https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app with the supplied test owner account. Open /admin/notifications. Follow the attached recording using the authorized test assets. Never enter a personal phone number. Use https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/login and https://frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app/booking/salon/demo-barber-salon. Use the supplied test recipient, Frizeo QA as the name and no email. Select the WhatsApp checkbox. Check the latest messages in /admin/notifications. Other event types currently require manual dispatch.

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
