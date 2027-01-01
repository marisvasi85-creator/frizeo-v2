# Frizeo 3.0 — Public Release Readiness

## Actualizare 29 decembrie 2026

Auditul de mai jos rămâne valabil pentru constatările din 27 decembrie. Această secțiune adaugă numai ce s-a schimbat sau s-a verificat după aceea. Nu autorizează merge în `main`, migrări de producție sau activarea unui serviciu comercial.

Stare verificată:

- `origin/main` `89b1344`. `www.frizeo.ro` este deploymentul `dpl_HkX3YbQTB8srQtnjQpZEhrZKRZz8`.
- `origin/staging` `fd321f0`, după PR 161. `staging.frizeo.ro` este `dpl_2xJJp941cUx3uxgcax6JUVQYsqDy`.
- Preview-ul Vercel folosește Supabase Staging `fanxxytfuhnakfdzwssd`. Producția folosește `shsompeyazrvswnjmlmw`.
- PR 159 este pe staging. Remedierile de mobil, hartă și rezumat de programare au fost portate pe `main` prin PR 164. PR 164 rămâne deschis. Meniul, harta goală, popup-ul hărții și rezumatul au fost văzute pe preview, desktop și mobil. Layout-ul din `/admin/bookings` nu a putut fi verificat în browser: lipsesc parolele QA, iar `/admin/bookings` redirecționează la login.
- Producția publică vinde încă trialul de 30 de zile, Free cu 80 de programări și SMS inclus. `/data-deletion` și `/dpa` răspund 404 pe producție. Staging are `/dpa`. Propunerile juridice sunt în `docs/LEGAL_CHANGES_FOR_APPROVAL.md`, pe branch-ul `cursor/legal-copy-proposals-3b88`, și nu sunt publicate.

### Loturi de lansare

Fiecare lot se promovează separat. Nu se face merge integral `staging` → `main`.

1. Remedieri sigure pentru versiunea actuală: PR 164, după verificarea rămasă și aprobarea de merge. Separat, paginile publice de ștergere și informarea despre roluri, numai după aprobare și validare juridică.
2. Fundația Frizeo 3.0 și migrările compatibile: numai după un plan de migrare pe producție, backup și rollback. Migrările de staging de la `20261005071701` încolo nu sunt pe producție.
3. Abonamente, entitlements și credite: după înghețarea catalogului. D-004 rămâne catalogul aprobat. Prețurile 69/39 din PR 154 nu se publică.
4. Marketplace și Premium Suite: după lotul de entitlements și după alinierea copy-ului.
5. Stripe Connect, WhatsApp și celelalte integrări: numai după validare. WhatsApp nu este disponibil comercial. Plățile client rămân oprite în producție până există politică publică aprobată.

### Rollback pentru versiunea actuală

Deploymentul curent de producție este `dpl_HkX3YbQTB8srQtnjQpZEhrZKRZz8`. Candidații de rollback deja păstrați sunt `dpl_7o18RRXVXNobtuRaKbPPVSDFTEyM` și `dpl_6UksbErbJ66SKLN27bXn9ycX8cwB`. Un rollback de aplicație nu anulează o migrare. Migrările de producție nu se aplică în acest pas. Backup-ul și restore-ul Supabase Production nu au fost reexecutate aici.

**Data auditului:** 27 decembrie 2026  
**Bază git a auditului:** `staging` `d57e7164ddd79729bb09729102b04b70781674d2` (după merge PR 156 și PR 157)  
**Remediere:** branch `cursor/public-release-remediation-3b88`, după merge PR 158. Propunerile comerciale sunt în `COMMERCIAL_COPY_AFTER_PHASE6.md`.  
**Runtime verificat:** [https://staging.frizeo.ro](https://staging.frizeo.ro)  
**Producție comparată, doar citire:** [https://www.frizeo.ro](https://www.frizeo.ro)  
**Phase 6 consultat exclusiv read-only:** draft PR 154, branch `codex/phase6-commercial` `82a2e10`

Acest document nu modifică produsul. Nu autorizează lansarea, merge-ul în `main`, Production, Supabase Production sau Stripe Live.

WhatsApp **nu** este considerat disponibil comercial. Ghidul care pune linkul de programări într-un mesaj WhatsApp nu este un produs de reminder WhatsApp.

Evaluarea vizuală aprofundată a marketplace-ului rămâne după lansare, când există date reale. Staging are un singur salon demo.

## Cum a fost verificat

### În browser, pe staging

Verificare vizuală în browserul agentului, pe `https://staging.frizeo.ro`, la 1280×800 și 390×844. Nu s-a deschis producția. Nu s-a trimis nicio programare, nu s-a creat cont și nu s-a autentificat nimeni.

Pagini deschise: `/`, `/pricing`, `/programari-online-frizerie`, `/marketing-ai`, `/faq`, `/frizerii`, pagina salonului demo, profilul frizerului, fluxul de programare până la câmpurile de confirmare, `/terms`, `/privacy`, `/cookies`, `/contact`, `/login`, `/signup`. Linkurile din header și footer au fost apăsate pe desktop.

Capturi: `/opt/cursor/artifacts/verify/` și `/opt/cursor/artifacts/gaps/`. Înregistrare: walkthrough-ul de verificare staging.

### Doar din cod sau din HTML, fără interacțiune de browser

- JSON-LD, meta description, `robots.txt`, sitemap și ETag-urile de deploy.
- Comparația cu `www.frizeo.ro`, făcută prin citirea HTML-ului public, fără sesiune de browser pe producție.
- PR 154, citit read-only.
- Flag-urile `phase1Enabled()`, `LEGAL_PRICING`, `getPricingOffer()`, `refundPolicyVersion` și textul de acceptare a plății de test.
- Faptul că `LegalPageLayout` folosește clase `prose`, iar proiectul nu declară pluginul de typography. Efectul vizual al titlurilor a fost văzut și în browser.

### Fluxuri autentificate

Browserul poate deschide `/login` și `/signup`. Formularul de login are email, parolă și buton activ. Nu exista sesiune: în contextul nou, stocarea locală avea doar consimțământul de cookies.

Nu s-au putut testa adminul, setările salonului, checkout-ul Stripe sau programările din cont. Lipsesc:

- un email și o parolă de test pentru un salon de pe staging;
- `.env.local` în acest workspace;
- `NEXT_PUBLIC_SUPABASE_URL` și cheile Supabase în mediul agentului.

Nu s-a creat un cont nou, pentru că asta ar scrie în baza de staging și poate cere confirmare pe email.

## Verdict

Frizeo 3.0 **nu este pregătit pentru lansare publică**.

Pe staging, catalogul și `/pricing` descriu deja direcția aprobată: programări gratuite și nelimitate, Free până la 5 frizeri, SMS ca achiziție separată. Pagina principală, pagina pentru frizeri, FAQ, JSON-LD și o parte din termeni încă vând oferta veche: trial 30 de zile, SMS inclus, Free cu 80 de programări.

Producția publică încă arată oferta veche pe `/`, `/pricing` și `/terms`. Flag-urile Frizeo 3.0 sunt legate de staging izolat, deci un deploy de cod fără actualizarea copy-ului și a documentelor legale nu schimbă contractul public, iar activarea ofertei noi fără această aliniere publică afirmații contradictorii.

Plățile clientului, avansul și rambursarea există ca pilot staging. Nu există o pagină publică de politică, iar termenii și confidențialitatea nu le descriu.

## Dovezi de mediu

| Element | Stare |
|---|---|
| `origin/staging` | `d57e716`, merge PR 157 după PR 156 |
| Deploy automat staging | GitHub deployment `8876900385`, SHA `d57e716`, Vercel `success`, finalizat 27 Dec 2026 09:26 (Europe/Bucharest) |
| SHA servit | `https://staging.frizeo.ro/` și aliasul `frizeo-vercel-git-staging-…` au același ETag de homepage `fcafd478a33ba988b5f39d0d4989fe24` ca URL-ul unic al deploymentului `d57e716`. Același ETag de `/pricing`: `9c8ba770974fec1deb55441bef1cc622`. |
| Indexare staging | `robots.txt` = `Disallow: /`, paginile au `noindex, nofollow`, sitemap gol. Corect pentru laborator. |
| Indexare producție | `robots.txt` permite paginile publice; sitemap-ul listează marketing, legal și saloane. |
| PR 154 | Draft, neintegrat. Catalog propus: Pro 69 lei + 39 lei / loc suplimentar. Checkout Preview blocat. Welcome Pack include cote WhatsApp. Nu este ofertă publică. |

Direcția comercială folosită în audit:

- `AGENTS.md`: booking de bază gratuit și nelimitat; monetizare prin premium și consumabile.
- `DECISIONS_LOG.md` D-001, D-004, D-006, D-010: booking/marketplace/reputație gratuite; catalog Free 0 / Pro 79 / Pro+ 199; SMS separat pe oferta nouă; suita premium.
- D-004 rămâne decizia aprobată. Prețurile 69/39 din PR 154 nu înlocuiesc catalogul public până la o decizie nouă și până la integrarea Phase 6.
- D-019: Connect și avansurile sunt pilot staging, cu review juridic înainte de producție.

## Probleme

### P0 — blochează lansarea publică

#### P0-1. Oferta publică se contrazice pe același site staging

**Constatare.** Pe staging, `/pricing` spune: programări gratuite și nelimitate, conturile noi încep cu Free, SMS-ul va fi achiziție separată, Free până la 5 frizeri, Pro 79, Pro+ 199, Business 329. Homepage-ul spune în același timp „SMS Reminder inclus”, „Începe gratuit 30 zile” și „Fără costuri suplimentare”. FAQ-ul de pe homepage folosește catalogul nou și regula SMS separată. `/programari-online-frizerie` spune trial 30 de zile, SMS pe Pro / Pro+ / trial și „Free rămâne disponibil după trial (80 programări / lună)”.

**Dovezi.** HTML live staging, 27 Dec 2026; `app/(marketing)/page.tsx`; `app/(marketing)/programari-online-frizerie/page.tsx`; `lib/legal/company.ts` (`LEGAL_PRICING`); `lib/billing/pricingOffer.ts`; `lib/site/faqContent.ts`.

**Fișiere.** `app/(marketing)/page.tsx`, `app/(marketing)/programari-online-frizerie/page.tsx`, `app/(marketing)/marketing-ai/page.tsx`, `lib/legal/company.ts`, `lib/site/faqContent.ts`, `lib/site/jsonLd.ts`, `lib/site/metadata.ts`.

**Soluție.** O singură sursă de ofertă pentru toate paginile publice. Până la Phase 6, sursa este catalogul staging aprobat prin D-004, nu `LEGAL_PRICING` și nu prețurile draft 69/39. Scoate trialul de 30 de zile, SMS-ul inclus și limita de 80 de programări din orice pagină care descrie oferta nouă.

**Acceptare.** Pe staging, `/`, `/pricing`, `/faq`, `/programari-online-frizerie`, `/marketing-ai` și JSON-LD spun aceleași prețuri, aceleași locuri, „programări nelimitate” și aceeași regulă SMS. Nicio pagină publică nu mai menționează 80 de programări sau trial de 30 de zile pentru oferta nouă.

#### P0-2. Documentele legale nu descriu oferta care ar fi lansată

**Constatare.** Pe staging, `/terms` nu mai listează planurile vechi și trimite la `/pricing`, dar textul SMS rămâne cel vechi. În browser s-au citit: „notificări SMS (unde sunt incluse în plan)”, „Fără credite. Fără reîncărcări.”, „Pe planurile Pro, Pro+ și în perioada Trial, SMS-ul este destinat reminder-elor.” și, la Fair Use, „Notificările SMS incluse în abonament…”. Asta contrazice `/pricing` și D-006. Pe producție, `/terms` încă publică Free cu 1 frizer, 80 de programări, SMS inclus pe Pro/Pro+ și trial 30 de zile. `LEGAL_COMPANY.lastUpdated` este 15 noiembrie 2026.

**Dovezi.** `https://staging.frizeo.ro/terms`, `https://www.frizeo.ro/terms`, `app/terms/page.tsx`.

**Fișiere.** `app/terms/page.tsx`, `lib/legal/company.ts`, `app/(marketing)/pricing/page.tsx`.

**Soluție.** Rescrie secțiunea de planuri și SMS după oferta aprobată pentru lansare. Păstrează separat cohorta legacy (D-007). Actualizează data documentului numai după textul final.

**Acceptare.** Termenii publicați pe domeniul de lansare descriu aceleași planuri ca `/pricing`, nu promit SMS inclus dacă oferta nouă îl vinde separat, și explică tratamentul abonaților existenți. Textul este validat juridic înainte de publicare.

#### P0-3. Avansul, anularea și rambursarea nu au politică publică

**Constatare.** Pilotul Connect este pe staging. Fluxul de plată, când un serviciu cere avans, cere acceptarea „politicii de plată și rambursare de test” (`staging_full_v1`: rambursare integrală în Test Mode). Nu există pagină publică pentru anulare, avans sau rambursare. `/terms` acoperă anularea abonamentului Frizeo, nu anularea programării clientului. `/privacy` descrie Stripe doar pentru abonament. `/cookies` menționează Stripe Checkout pentru plan plătit, nu plata clientului către salon. Pe salonul demo, formularul de programare nu a cerut plată; serviciile demo nu au afișat avans.

**Dovezi.** `lib/payments/display.ts`, `app/booking/[barberId]/components/BookingClient.tsx`, `docs/marketplace/CANCELLATION_AND_REFUND_POLICY.md` (șablon, nu politică finală), `app/terms/page.tsx`, `app/privacy/page.tsx`, `app/cookies/page.tsx`. Verificare live a formularului demo: serviciu, dată, oră, nume, telefon; fără text de avans.

**Fișiere.** cele de mai sus, plus `docs/marketplace/PAYMENTS_AND_DEPOSITS.md`, `docs/marketplace/STRIPE_CONNECT.md`.

**Soluție.** Nu activa plățile clientului în producție. Înainte de orice lansare cu avans: politică publică versionată, acceptare explicită, și actualizarea termenilor, confidențialității și cookies. Până atunci, marketingul nu trebuie să promită plată online, avans sau rambursare.

**Acceptare.** Fie plățile client rămân oprite în producție și nicio pagină publică nu le prezintă ca disponibile, fie există politică publică aprobată juridic, legată din formular înainte de plată, iar documentele legale descriu rolul Frizeo, al salonului și al Stripe Connect.

#### P0-4. Marketing AI este prezentat ca inclus sau „Coming Soon”, nu ca premium

**Constatare.** Homepage-ul promovează generarea de conținut, apoi listează „Marketing AI (Coming Soon)”. `/marketing-ai` spune că este inclus în Free, Pro și Pro+, cu limite zilnice și trial. FAQ-ul spune același lucru și nu depinde de `phase1Enabled()`. D-010 pune Marketing AI în suita premium. Pe staging, Phase 4 îl tratează ca entitlement, cu demo configurabil și credite pe catalogul nou. `/pricing` spune doar „Acces demonstrativ configurabil” pe Free și „Funcționalități premium” pe planurile plătite.

**Dovezi.** `app/(marketing)/page.tsx`, `app/(marketing)/marketing-ai/page.tsx`, `lib/site/faqContent.ts`, `docs/marketplace/IMPLEMENTATION_STATUS.md` Phase 4, live `/marketing-ai` și `/faq`.

**Soluție.** Aliniază toate paginile la regula de acces reală din mediul de lansare. Nu spune „inclus” dacă accesul este premium, demo sau oprit. Nu spune „Coming Soon” dacă funcția este deja vandabilă, și invers.

**Acceptare.** Un vizitator citește aceeași regulă pe homepage, `/marketing-ai`, `/faq` și `/pricing`: cine are acces, dacă există demo, și că nu este un canal WhatsApp.

### P1 — de rezolvat înainte de anunțul public

#### P1-1. JSON-LD și meta description rămân pe oferta veche

**Constatare.** Homepage-ul staging emite `SoftwareApplication` cu oferte Pro 79 și Pro+ 199 din `LEGAL_PRICING`, fără Free. Description-ul paginii spune „SMS Reminder inclus” și „Trial 30 zile, fără card.” Meta description de pe `/faq` încă întreabă despre trial. `SITE_DESCRIPTION` menționează Marketing AI. Canonical-urile folosesc `https://www.frizeo.ro`, corect pentru producție; staging este oricum `noindex`.

**Fișiere.** `lib/site/jsonLd.ts`, `lib/site/metadata.ts`, `app/(marketing)/page.tsx`.

**Soluție.** Generează ofertele JSON-LD din aceeași sursă ca `/pricing`. Rescrie description-ul după oferta lansată.

**Acceptare.** View-source pe producție, după pregătire, nu conține trial, SMS inclus sau prețuri care nu apar pe `/pricing`.

#### P1-2. Planul Business este public pe staging, dar rămâne propunere

**Constatare.** `/pricing` pe staging arată Business 329 lei, „Configurație provizorie”. D-004 nu include Business. P-001 este propunere: 329 lei, până la 5 frizeri, de validat față de Free.

**Fișiere.** `lib/billing/pricingOffer.ts`, `lib/billing/phase1.ts`, `lib/billing/catalog.ts`, `docs/marketplace/DECISIONS_LOG.md`.

**Soluție.** Scoate Business din pagina publică până la o decizie aprobată, sau aprobă planul și descrie-l complet, inclusiv diferența față de Free.

**Acceptare.** Niciun plan public nu are starea „provizoriu”. Catalogul public coincide cu `DECISIONS_LOG.md`.

#### P1-3. Producția publică vinde încă oferta veche

**Constatare.** `www.frizeo.ro` și `www.frizeo.ro/pricing` arată Free 1 frizer, 80 programări, SMS pe Pro/Pro+/trial, trial 30 de zile. `www.frizeo.ro/terms` publică aceleași planuri și trialul de 30 de zile. Asta este coerent cu producția actuală, nu cu Frizeo 3.0. Lansarea cere un plan explicit: ori se publică oferta nouă împreună cu legalul, ori 3.0 nu se anunță.

**Acceptare.** Checklist de lansare semnat: copy, pricing, terms, privacy, cookies, JSON-LD și FAQ sunt pe aceeași ofertă în același release.

#### P1-4. Navigația de marketing dispare pe mobil

**Constatare.** Sub `sm`, header-ul păstrează doar Autentificare și Creează cont. FAQ, Frizerii, Prețuri, Contact și Marketing AI nu au meniu alternativ. Footer-ul le păstrează, dar utilizatorul trebuie să deruleze până jos.

**Fișiere.** `app/(marketing)/layout.tsx`, `app/components/Footer.tsx`.

**Soluție.** Meniu mobil cu aceleași destinații ca header-ul desktop.

**Acceptare.** La ~390 px, Prețuri, Frizerii și FAQ sunt accesibile fără a depinde doar de footer.

#### P1-5. Bannerul de cookies acoperă CTA-uri

**Constatare.** Bannerul fix acoperă CTA-urile de plan de pe `/pricing` desktop și o parte din cardul Free pe mobil. Pe homepage desktop, CTA-ul „Începe gratuit 30 zile” rămâne vizibil, dar bannerul acoperă textul de sub el. Pe homepage mobil, bannerul acoperă „Vezi demo”. Pe `/signup`, acoperă „Continuă” și „Autentificare”. Pe `/contact`, acoperă cardul „Abonamente & Custom” și, pe mobil, taie linkul `info@frizeo.ro`. Linkurile legale din banner sunt prezente.

**Fișiere.** `app/components/CookieBanner.tsx`.

**Soluție.** Rezervă spațiu sau mută bannerul astfel încât CTA-ul principal și primul card de preț să rămână apăsabile.

**Acceptare.** Pe desktop și mobil, CTA-ul principal al paginii și primul CTA de plan sunt vizibile și apăsabile cu bannerul deschis.

#### P1-6. Harta publică folosește text de administrare

**Constatare.** Pe `/frizerii`, harta spune: „Niciun salon din listă nu are coordonate pe hartă încă. Completează lat/lng în locația salonului.” Pagina de oraș trimite la Admin → Salon.

**Fișiere.** `app/(marketing)/frizerii/DirectoryMap.tsx`, `app/(marketing)/frizerii/[city]/page.tsx`.

**Soluție.** Mesaj public, fără instrucțiuni de admin. Evaluarea vizuală a hărții cu date reale rămâne după lansare.

**Acceptare.** Un vizitator nu vede „lat/lng” sau „Admin → Salon”.

#### P1-7. Pagina de contact descrie alt prag pentru Custom

**Constatare.** În browser, `/contact` spune: „Upgrade Pro / Pro+ sau plan personalizat (4+ frizeri).” `/pricing` pe staging arată Business până la 5 frizeri și Custom „Peste 5 frizeri”. FAQ-ul de preț omite Business.

**Fișiere.** `app/(marketing)/contact/page.tsx`, `lib/billing/pricingOffer.ts`.

**Soluție.** Folosește același prag de locuri pe contact, pricing și FAQ, după catalogul aprobat.

**Acceptare.** Contact, pricing și FAQ numesc aceleași planuri și aceleași limite de frizeri.

### P2 — de făcut înainte sau imediat după lansare, fără a schimba oferta

#### P2-1. Formularul de programare nu rezumă data și ora înainte de confirmare

Pe demo, după alegerea orei, formularul arată serviciul, durata și prețul, apoi nume, telefon, email opțional și mențiuni. Data și ora rămân doar în pașii de deasupra. Eticheta „Mentiuni” nu are diacritică.

**Fișiere.** `app/booking/[barberId]/components/BookingClient.tsx`, `app/booking/[barberId]/components/PublicServiceChoices.tsx`.

**Acceptare.** Înainte de confirmare, clientul vede serviciul, data, ora și prețul în același rezumat.

#### P2-2. Pagina salonului pune recenzia înaintea alegerii frizerului

„Programează-te” pe `/booking/salon/demo-barber-salon` duce la `#echipa`. Formularul de recenzie este deasupra listei. Fluxul funcționează, dar CTA-ul principal nu deschide direct programarea.

**Acceptare.** De pe pagina salonului, drumul până la formular este evident pe mobil și desktop.

#### P2-3. Confidențialitate: URL-uri OAuth tăiate pe mobil

Pe 390 px, pagina nu derulează orizontal, iar `overflow-x: clip` taie URL-urile. În browser s-au văzut tăiate `https://www.googleapis.com/auth/calendar`, `https://www.googleapis.com/auth/userinfo.email` și `https://www.googleapis.com/auth/business.manage`.

**Fișiere.** `app/privacy/page.tsx`.

**Acceptare.** La 390 px, fiecare scope OAuth se poate citi integral, prin wrap sau derulare.

#### P2-4. Conținut demo pe staging

Recenzia publică „Verificare recenzie test 9 decembrie” este acceptabilă pe staging. Nu trebuie să ajungă pe producție ca dovadă de încredere.

#### P2-5. `/pricing` cu 5 carduri

Custom trece singur pe al doilea rând. Acceptabil dacă Business rămâne, dar layout-ul trebuie reverificat după decizia de catalog.

### P3 — polish

- Homepage: secțiunea Marketing AI este amplă, iar grila de funcții spune Coming Soon.
- Descrierea Pro+ de pe homepage („Admin + frizer…”) nu enumeră limita de 3 frizeri, deși `/pricing` o face.
- Linkul Fair Use de pe `/pricing` duce la `/terms`, iar secțiunea Fair Use vorbește despre SMS. După schimbarea regulii SMS, textul trebuie rescris.
- Calendarul de programare a rămas câteva secunde în stare de încărcare după alegerea serviciului, pe staging.
- Canonical și JSON-LD folosesc `www.frizeo.ro` și pe staging; acceptabil cât timp staging este `noindex`.
- Pe `/terms`, titlurile de secțiune sunt doar puțin mai accentuate decât paragrafele. Layout-ul cere clase `prose`, iar proiectul nu declară pluginul de typography.
- FAQ-ul de preț de pe staging omite planul Business, deși `/pricing` îl arată.

## Ce este în regulă

- În browser, staging a încărcat `/`, `/pricing`, `/programari-online-frizerie`, `/marketing-ai`, `/faq`, `/frizerii`, `/contact`, pagina salonului demo, profilul frizerului, `/terms`, `/privacy`, `/cookies`, `/login` și `/signup`. Linkurile din header și footer au dus la paginile așteptate.
- CTA-urile principale de marketing duc la `/signup` sau `/pricing`. CTA-urile Business/Custom de pe `/pricing` duc la `/contact`.
- Footer-ul legal există pe paginile verificate: confidențialitate, termeni, cookies.
- `/frizerii` pe staging este marketplace-ul Phase 3: căutare după nume, localitate, serviciu, rating; un rezultat demo; linkuri către salon și frizer.
- Profilul public al frizerului, `https://staging.frizeo.ro/booking/salon/demo-barber-salon/demo-barber`, arată servicii, prețuri, programare, locație, hartă și recenzii.
- Redirectul `/{salon}/{frizer}` ajunge la `/booking/salon/{salon}/{frizer}`.
- Formularul public de programare pe demo permite alegerea serviciului, datei și orei, fără autentificare.
- Nu s-a găsit o promisiune că Frizeo trimite remindere WhatsApp. WhatsApp apare ca loc unde pui linkul și ca date de contact „WhatsApp Business”.
- Ghidul `/ghid/programari-whatsapp` descrie trimiterea manuală a linkului, nu Cloud API.
- Plățile din formular, când există, sunt marcate în cod ca test. Nu au fost activate în acest audit.

## Phase 6, consultat read-only

PR 154 nu este pe staging. Nu trebuie tratat ca ofertă publică.

Diferențe față de staging-ul actual:

- Propus: Pro 69 lei și 39 lei pentru fiecare loc suplimentar, în loc de Pro 79 / Pro+ 199.
- Welcome Pack propus include WhatsApp, SMS, Marketing AI, asistent și email. WhatsApp rămâne necomercial.
- PR 154 spune că pagina existentă încă arăta Pro la 79 lei și că prețurile Stripe Test sunt pe Preview-ul branch-ului staging, nu pe draft.
- Checkout-ul de pe Preview era blocat; validarea end-to-end nu este demonstrată.

Regulă pentru copy: nu publica 69/39 și nu publica pachete WhatsApp până când Phase 6 este aprobat, integrat și prețurile sunt cele contractuale.

## Aspecte care necesită validare juridică

Acestea nu sunt opinii juridice. Trebuie confirmate de un jurist înainte de publicare.

1. Textul final al termenilor pentru oferta 3.0: Free nelimitat, locuri, premium, SMS ca achiziție separată, credite, Fair Use.
2. Păstrarea beneficiilor abonaților existenți (D-007) și comunicarea trecerii de la trial/SMS inclus.
3. Dacă și când trialul de 30 de zile dispare pentru conturile noi, și ce se întâmplă cu trialurile în curs.
4. Politica de anulare a programării, avans, no-show, rambursare, cine este comerciantul (salonul vs Frizeo) și rolul Stripe Connect.
5. Informarea clientului înainte de plată: preț, avans, rest de plată, termen de anulare, versiunea politicii acceptate.
6. Confidențialitate: date de plată ale clientului, Stripe Connect, retenție, roluri operator/persoană împuternicită.
7. Cookies: Stripe Checkout pentru plata clientului, nu doar pentru abonamentul salonului.
8. Mențiunile „WhatsApp Business” din footer și paginile legale: sunt date de contact ale Frizeo, nu un serviciu de notificare către clienții salonului. Textul trebuie să nu sugereze altceva.
9. Afirmațiile SEO/Google de pe homepage: există deja disclaimer „fără promisiuni de poziții”; de păstrat.
10. Business 329 lei și orice preț Phase 6, numai după decizie comercială și text contractual.
11. Dreptul de retragere / rambursare pentru abonamentul SaaS, separat de rambursarea avansului de programare.
12. Recenziile publice și textele demo, dacă sunt folosite în materiale de lansare.

## Starea remedierilor independente de Phase 6

Aceste puncte sunt tratate pe PR 159, branch `cursor/public-release-remediation-3b88`. Verificarea de browser s-a făcut pe preview-ul Vercel al branch-ului, desktop 1280×800 și mobil 390×844. PR-ul nu este integrat în staging.

- P1-4 navigare mobilă: meniu cu Marketing AI, FAQ, Frizerii, Prețuri și Contact. După navigare, meniul se închide.
- P1-5 banner cookies: consimțământul rămâne; pagina rezervă înălțimea bannerului, iar zona goală din jurul lui nu mai blochează clickurile. CTA-urile de jos devin accesibile după derulare.
- P1-6 mesaj hartă: text pentru vizitator, fără `lat/lng` și fără `Admin → Salon`. Cardul cu o singură recenzie afișează „1 recenzie a salonului”.
- P2-1 rezumat programare: serviciu, dată și oră înainte de confirmare; eticheta `Mențiuni`.
- P2-3 pagini legale: URL-urile și codurile se rup pe mobil; titlurile de secțiune au stil propriu.

Rămân deschise, pentru că depind de catalog, de Phase 6 sau de validare juridică: P0-1, P0-2, P0-3, P0-4, P1-1, P1-2, P1-3, P1-7. Vezi `COMMERCIAL_COPY_AFTER_PHASE6.md`. `lib/google/syncBookingEvent.ts` păstrează „Mentiuni” pentru că fișierul este deja modificat în PR 154.

## Ordinea recomandată de implementare

1. Îngheață oferta de lansare: D-001 / D-004 / D-006, sau o decizie nouă dacă Phase 6 intră în același release. Nu amesteca 79/199 cu 69/39.
2. Oprește contradicțiile P0 de copy: homepage, pagină frizeri, Marketing AI, FAQ, JSON-LD, meta, contact.
3. Actualizează termenii, confidențialitatea și cookies după textul juridic. Păstrează legacy separat.
4. Decide poarta plăților client: rămân oprite în producție, sau se publică politica de anulare/avans/rambursare. Fără politică, fără activare.
5. Scoate Business de pe pagina publică sau aprobă-l.
6. Repară mobilul, bannerul de cookies și mesajul hărții. Aceste reparații sunt pe PR 159 și au fost verificate pe preview, nu încă pe staging.
7. După integrarea PR 159, reverifică staging pe aceleași URL-uri, desktop și mobil, apoi abia după aceea planifică release-ul spre producție.
8. Evaluarea vizuală a marketplace-ului, cu saloane reale, după lansare.

## În afara acestui audit

- Nicio modificare de UI sau funcționalitate.
- Nicio migrare.
- Niciun deploy manual.
- PR 154 și PR 155 rămân neatinse.
- Production, Supabase Production și Stripe Live nu au fost modificate.
- SHA-ul de producție `www.frizeo.ro` nu a fost citit din Vercel; comparația de producție este pe HTML-ul public.
