# Frizeo 3.0 — Implementation Status

**Data verificării:** 20 decembrie 2026
**Branch Phase 3:** `feature/frizeo-3-marketplace`
**Bază Phase 3:** `553e19018ce88b6007d1dd5b40915197da423ac7` (staging)
**Branch Phase 1:** `feature/frizeo-3-entitlements`
**Bază main verificată:** `89b134488dd420d6c805d80ba40ea48da88a9748`
**Staging verificat:** `1d84b7cb4978bfb6b533e4f381f4e4b4b197a1eb`
**Tipul verificării:** cod, build, teste țintite și migrări pe Supabase Staging.

## 1. Rezumat executiv

### Phase 5 — Payments & Deposits

- Pilot implementat pe branch-ul `codex/frizeo-3-payments`, pornit din staging `67933d7`. Migrarea `20261220110657_frizeo_3_connect_deposits.sql` este înregistrată pe Supabase Staging.
- Ownerul conectează un cont Stripe Standard prin onboarding găzduit. Pilotul permite saloanelor premium configurarea unei plăți fixe, procentuale sau integrale în RON, per serviciu. Catalogul stochează versiunea regulii, iar tentativa păstrează suma, serviciul și acceptarea clientului.
- Checkoutul acceptă carduri de test în contul conectat. După verificarea contului, sumei, monedei, sesiunii, PaymentIntentului și charge-ului, bookingul se confirmă atomic și intră în outbox-ul existent. Un redirect nu constituie confirmare.
- Holdul rămâne 10 minute. Checkoutul are o expirare de rezervă de 32 de minute și poate fi închis mai devreme prin reconciliere. Orice plată prea târzie intră în rambursare integrală. Anularea după plată înregistrează cererea de refund în aceeași tranzacție. Reprogramarea păstrează același serviciu și asocierea cu plata. Neprezentarea se auditează, fără o taxare nouă.
- Istoricul și totalurile pe lună apar în **Plăți și avansuri**. Webhookul Connect este separat de Stripe Billing și procesarea consumabilelor.

| Configurație | Reguli |
|---|---|
| `FRIZEO_3_CONNECT_PAYMENTS=true` | Flag implicit oprit, activat numai pentru Preview pe branch-ul staging. Oprirea blochează checkouturi noi și păstrează reconcilierea semnată. |
| `FRIZEO_3_CONNECT_STRIPE_KEY` | Cheie dedicată configurată pe staging. Aplicația acceptă numai prefix de test. |
| `FRIZEO_3_CONNECT_WEBHOOK_SECRET` | Secret exclusiv pentru destinația Connect `/api/payments/connect/webhook`. |
| Joburi de fundal | Folosesc regulile staging existente. Cu joburile oprite, pagina de plată și ownerul pot verifica manual starea, iar webhookul procesează evenimentele Stripe. |

Au fost verificate tranzacțional izolarea, cele trei moduri de calcul, protecția confirmării neplătite, replay-ul, reprogramarea, anularea și plata întârziată în `tests/sql/frizeo3-connect-deposits.sql`.

Pe [staging.frizeo.ro](https://staging.frizeo.ro), ownerul a obținut linkul de onboarding găzduit pentru un cont Standard RO de test. Separat, o plată directă de 20 lei prin Stripe Checkout Sandbox a menținut rezervarea în așteptare până la plata verificată. Webhookul semnat a confirmat programarea o singură dată. Reprogramarea a păstrat același ID, iar anularea a rambursat integral suma, cu confirmare Stripe și evenimente de refund recepționate. Acceptarea finală a onboardingului Standard RO și viramentul către o bancă nu au fost validate. Juridicul, fiscalitatea, retenția datelor financiare și activarea în production rămân porți separate.

### Phase 4 — Premium Suite

- Branch `codex/frizeo-3-premium`, pornit de la staging `ca86758cef21d8af3579594f86bde7d6d55f3f27`. Migrarea `20261220094708_frizeo_3_premium_suite.sql` este înregistrată în Supabase Staging.
- Motorul versionat decide accesul per salon la Marketing AI, Asistent AI, statistici avansate, Email salon și automatizări. Operațiunile demo și limitele de uz sunt rezervate atomic pe salon și capabilitate. Demo-ul necesită grant configurat, cu expirare și revocare. Raportul de bază rămâne disponibil pe Free.
- Pentru catalogul plătit nou, un lot Marketing AI generat cu furnizorul consumă un credit din soldul Marketing AI. Șabloanele locale consumă zero credite, iar rezultatele incerte rămân de reconciliat. Cohorta legacy păstrează politica anterioară. Asistentul folosește o limită per salon și înregistrează tokenii fiecărui apel. Confirmările sale sunt de unică folosință în Phase 4.
- Email salon are contacte cu consimțământ separat de platformă, segmente după etichetă, drafturi, campanii programate, recurență săptămânală, oprire, istoric de livrare și dezabonare. Workerul verifică entitlementul și consimțământul la procesare. Simularea este implicită pe staging. Sandboxul Resend este opțional și folosește destinatarul sintetic al furnizorului.
- Super Admin vede operațiunile, creditele și costurile estimate per salon, funcție și monedă. Costul este calculat numai cu un tarif datat și atribuit unei surse. Facturile emise în staging oferă o referință brută. Estimarea diferenței apare doar dacă acele costuri sunt cunoscute în RON.

| Configurație | Comportament pe staging |
|---|---|
| `FRIZEO_3_PREMIUM_SUITE=false` | Revine la interfețele anterioare. Accesul nou rămâne limitat la Supabase Staging și Phase 1 activă. |
| `FRIZEO_3_FREE_PREMIUM_DEMO=true` | Activează numai granturile explicite. Durata, cotele comerciale și eligibilitatea demo rămân decizii deschise. |
| `FRIZEO_3_PREMIUM_DAILY_{MARKETING_AI,ASSISTANT_AI,FRIZEO_EMAIL,ANALYTICS,AUTOMATIONS}` | Praguri de QA configurabile. Implicit 50/25/100/50/20 pe zi UTC, în această ordine. |
| `FRIZEO_3_PREMIUM_RATES_JSON` | Catalog de estimare. Cheia este `provider/model` pentru AI, respectiv `provider` pentru tarif unitar. Valorile folosesc `currency`, `source` HTTPS și `effectiveFrom`, alături de `inputPerMillionMinor` și `outputPerMillionMinor` ori `unitMinor`. Fără o valoare configurată, costul furnizorului apare necunoscut. |
| `FRIZEO_3_PREMIUM_EMAIL_SANDBOX=resend` | Activează testul la adresa sintetică Resend. Implicit, coada simulează livrarea. |
| `FRIZEO_3_PREMIUM_AUTOMATION_WORKER=true` | Workerul acceptă doar POST cu Bearer și cere activarea separată a joburilor staging. Implicit, procesarea rămâne manuală din Email salon. |

Verificări de date în `tests/sql/frizeo3-premium-suite.sql` cu rollback. Revenirea la deploymentul anterior sau dezactivarea feature flagului păstrează soldurile, campaniile, istoricul și auditul. Planul Business rămâne provizoriu. Phase 4 nu creează produse Stripe și nu schimbă tarifele.

### Phase 3 — Identitate, recenzii și marketplace

- Identitatea profesională internă se leagă exclusiv de ID-ul contului Supabase Auth. Fotografia, biografia, specializările, portofoliul și evaluările individuale rămân cu profesionistul. Profilul public folosește ruta salonului curent.
- Transferul rezolvă invitația și verifică adresa confirmată a contului. Afilierea veche se arhivează și accesul la salonul vechi se revocă. Pentru programările viitoare confirmate sau în curs de rezervare, salonul trebuie să le reatribuie ori să le anuleze înainte de transfer. Ownerul transmite mai întâi proprietatea salonului prin fluxul existent. Pentru deschiderea propriului salon se creează o afiliere nouă pe Free și se configurează separat serviciile și orarul.
- Recenziile de salon și de frizer se salvează independent. Pentru recenziile fără vizită Frizeo, confirmarea autorului se face printr-un link de email de unică folosință, valabil 30 de minute. Etichetele publice disting verificarea adresei de verificarea programării. Recenziile existente și reviziile rămân în istoric. Deduplicarea inter-salon a recenziilor individuale folosește emailul normalizat. Telefonul fără email rămâne contextual salonului, pentru a evita asocierea unor persoane diferite.
- Politica de solicitări proactive, opt-out și cooldown rămâne în vigoare. Frizerul poate răspunde la recenziile sale și le poate raporta. Platform Creator poate ascunde sau reactiva recenzii raportate, cu audit. Ratingurile individuale și cele ale saloanelor folosesc agregări separate.
- Pe pagina salonului, recenziile salonului preced echipa. Numele și fotografia duc la profil, numărul evaluărilor duce la recenziile individuale, iar „Alege” duce la programare. Cardul afișează specializările și mesajul pentru lipsa recenziilor. Profilurile vizibile pot avea bookingul online dezactivat. QR-urile de booking și recenzii duc la destinații distincte.
- Directorul caută după nume de salon sau frizer și filtrează după localitate, serviciu și ratingul salonului. Rezultatele sunt paginate, folosesc harta existentă și sunt ordonate independent de plan. Staging rămâne neindexabil.

| Configurare staging | Comportament |
|---|---|
| `FRIZEO_3_MARKETPLACE=false` | Revine la interfețele anterioare. Funcțiile Phase 3 se activează doar cu proiectul Supabase Staging. |
| `FRIZEO_3_STAGING_REVIEW_EMAILS` | Listă de adrese de test aprobate pentru verificarea prin email. Fără listă, formularul păstrează răspunsul neutru și nu trimite emailuri. |
| `20261220090734_frizeo_3_professional_marketplace.sql` | Identitate, transfer atomic, recenzii, moderare și căutare. |
| `20261220090942_frizeo_3_marketplace_guardrails.sql` | Protejează crearea afilierilor din browser și unifică agregarea din director. |

Migrarea și scenariile tranzacționale din `tests/sql/frizeo3-professional-marketplace.sql` au fost verificate pe Supabase Staging. Datele de test au fost retrase. Pentru o regresie de interfață, se poate reveni la deployul staging anterior. Afilierile transferate, reviziile și auditul rămân în bază. O corecție de date se face printr-o migrare nouă.

### Phase 2 — Solduri și consumabile

Migrarea `20261219053104_frizeo_3_consumables.sql` este înregistrată pe Supabase Frizeo Staging. Verificarea tranzacțională `tests/sql/frizeo3-consumables.sql` acoperă separarea saloanelor și a soldurilor, replay, expirare și refund. Datele de test sunt retrase prin rollback.

- Trei solduri izolate per salon, cu loturi lunare, cumpărate sau promoționale. Creditul care expiră primul este rezervat primul. SMS-ul nu primește cotă lunară. Loturile lunare expiră la sfârșitul perioadei facturate.
- Stripe Checkout de test folosește un pachet determinat pe server. Webhookul confirmă plata și acordă creditul o singură dată. La refund sau dispută, partea neconsumată a lotului este blocată pentru verificare. Istoricul rămâne disponibil.
- Cotele lunare sunt legate de linia eligibilă din factura abonamentului activ din catalogul nou și de începutul perioadei. Schimbările prorata intră în calcul din următorul ciclu. Trialurile, facturile gratuite și facturile neachitate nu emit credite.
- Ownerul are solduri, simulare per canal, checkout și istoric în **Abonament → Solduri și consumabile**. Platform Assistant afișează soldurile salonului pentru utilizatorii săi autorizați.
- Consumul Marketing AI prin ledger este disponibil prin flag. WhatsApp și SMS validează consumul prin simulare pe staging. Livrarea prin furnizor rămâne în afara pilotului, iar SMS-ul contractat își păstrează ruta existentă.

| Configurare staging | Valoare implicită |
|---|---|
| `FRIZEO_3_CONSUMABLES=false` | Oprește Phase 2. Activarea este limitată la proiectul Supabase dedicat stagingului. |
| `FRIZEO_3_TOPUP_{WHATSAPP,SMS,MARKETING_AI}_{UNITS,AMOUNT_MINOR,STRIPE_PRICE}` | 100 credite și 1.000 bani per pachet de test, cu preț inline Test Mode. Un Price configurat trebuie să fie one-time, RON și să aibă suma stocată în comandă. |
| `FRIZEO_3_MONTHLY_{PRO,PRO_PLUS,BUSINESS}_WHATSAPP` | 300/900/1.500 pentru test. Business necesită `FRIZEO_3_BUSINESS_STRIPE_TEST_PRICE`. |
| `FRIZEO_3_MONTHLY_{PRO,PRO_PLUS,BUSINESS}_MARKETING_AI` | 0 până la configurarea cotei de test. |
| `FRIZEO_3_MARKETING_AI_CREDITS=true` | Oprit. Activează debitarea pe generații cu furnizor AI. Template-urile locale nu consumă credite. Un rezultat ambiguu ține rezervarea pentru reconciliere. |

Webhookul Stripe Test Mode folosește ruta existentă `/api/billing/webhook`. Contul de test accesibil în verificare nu avea destinație staging activă. Configurați în Workbench evenimentele `checkout.session.completed`, `invoice.paid`, `charge.refunded` și `charge.dispute.created` pentru procesare automată. În pilot, ownerul poate verifica plățile și facturile recente prin butonul **Verifică plățile în Stripe**. Serverul citește starea din API-ul Stripe Test Mode înainte de orice creditare. Un timeout al furnizorului se reconciliază din operațiile `uncertain`. O rambursare parțială trece întregul lot în verificare în pilot. Creditele deja consumate rămân în istoric.

### Phase 1 — Free Booking & Entitlements

- Branch-ul de implementare pornește din staging și preia separat documentația Phase 0.
- Resolverul din `lib/billing/entitlements.ts` folosește un catalog versionat pentru planul salonului, locuri, invitații și beneficiile SMS. UI și backend folosesc aceeași decizie. Modulele de consum și plăți au capabilități rezervate, inactive.
- Staging ignoră limita comercială în căile existente de booking. Validările de acces, suprapunere, hold și rate limiting rămân active.
- Înregistrările noi pornesc pe Free cu 5 locuri. Pro 79 lei/1 și Pro+ 199 lei/3 folosesc Stripe Test Mode pe staging. Business 329 lei/5 este o previzualizare configurabilă. Custom se negociază pentru peste 5 locuri.
- Migrarea `20261219051410_frizeo_3_entitlements.sql`, înregistrată în Supabase Frizeo Staging, adaugă versiunea catalogului, păstrează cohorta existentă și împiedică activările concurente peste plafon. Frizerii deja activi și invitațiile existente rămân după schimbarea planului.
- Demo-ul permite configurarea pe salon a funcției, perioadei, cotei și revocării. Demo-ul rămâne implicit oprit. Consumul și acordarea automată urmează regulile stabilite pentru fiecare modul.
- Separarea a fost verificată prin pagina de booking a salonului demo: domeniul staging servește un profil care există în proiectul Supabase Frizeo Staging și lipsește din baza de producție.

| Configurație Phase 1 | Comportament pe staging izolat |
|---|---|
| `FRIZEO_3_ENTITLEMENTS_V1=false` | Revine la catalogul anterior în aplicație. Protecția echipei la downgrade rămâne activă. |
| `FRIZEO_3_FREE_BOOKING=false` | Reactivează temporar verificarea veche a programărilor. |
| `FRIZEO_3_PREVIEW_BUSINESS=false` | Ascunde previzualizarea Business. |
| `FRIZEO_3_BUSINESS_PRICE_LEI` | Schimbă prețul de afișare. Valoare implicită 329. |
| `FRIZEO_3_FREE_PREMIUM_DEMO=true` | Afișează granturile configurate. Valoarea implicită este off. |

Pentru rollback, se poate reveni la deployul staging anterior. Migrarea este aditivă, iar datele catalogului și ale granturilor pot rămâne în bază. Dacă triggerul de locuri produce o regresie, remedierea trebuie înregistrată într-o migrare nouă pentru staging.

### Snapshot Phase 0

Phase 0 este completă ca fundație documentară. Direcția comercială, arhitectura, protecția legacy, reconcilierea main/staging și planul Phase 1 sunt consolidate.

Staging nu poate fi declarat complet pregătit operațional: codul poate fi inspectat, dar starea migrărilor aplicate, schedulerul extern, configurarea secretelor, webhookurile din dashboarduri și backup/restore nu sunt demonstrabile numai din repository. În plus, WhatsApp este doar o fundație nefuncțională, iar ledgerul de credite nu este conectat la consum sau Stripe.

Phase 1 poate începe în branch dedicat și staging după verificările P1.0, fără merge general și fără schimbări production.

## 2. Starea documentației

| Document | Stare | Rol |
|---|---|---|
| [FRIZEO_CURRENT_STATE_AUDIT.md](./FRIZEO_CURRENT_STATE_AUDIT.md) | complet pentru snapshotul auditat | arhitectură, identități, marketplace, reviews, booking |
| [FRIZEO_PRICING_AND_CREDITS_AUDIT.md](./FRIZEO_PRICING_AND_CREDITS_AUDIT.md) | complet pentru snapshotul auditat | planuri, Stripe, costuri, staging ledger |
| [MASTER_PLAN.md](./MASTER_PLAN.md) | consolidat | direcția Frizeo 3.0 și fazele |
| [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) | consolidat | reconciliere și plan tehnic Phase 1 |
| [DECISIONS_LOG.md](./DECISIONS_LOG.md) | consolidat | aprobări, propuneri și întrebări deschise |
| [PAYMENTS_AND_DEPOSITS.md](./PAYMENTS_AND_DEPOSITS.md) | conceptual | arhitectura modulului ulterior |
| [STRIPE_CONNECT.md](./STRIPE_CONNECT.md) | conceptual | model Connect și gates |
| [CANCELLATION_AND_REFUND_POLICY.md](./CANCELLATION_AND_REFUND_POLICY.md) | draft conceptual | politica de validat juridic |

## 3. Git și reconciliere

### Demonstrat

- `origin/main` și `origin/staging` au fost actualizate prin fetch înainte de comparație.
- Branch-ul curent pornește din `main` și conține numai documentația Phase 0.
- `main` și `staging` au divergență mare: 199 fișiere și aproximativ +27.129/−236 față de main.
- staging combină fundația de credits/usage cu Meta, TikTok, Google Business, WhatsApp, politici DPA/retention și alte schimbări.
- directorul local `marketing/` este preexistent, neversionat și în afara scope-ului; nu este inclus în commitul Phase 0.

### Strategie aprobată pentru lucru

- fără merge general main↔staging;
- fără cherry-pick al migrărilor agregate de integrare;
- port selectiv al conceptelor reutilizabile într-un branch Phase 1 pornit din main;
- PR separat spre staging, după verificări țintite;
- integrările Meta/TikTok/Google Business rămân protejate.

## 4. Infrastructură, migrări, cron și webhook

### Ce este demonstrat de cod

- Aplicația folosește Next.js App Router, Supabase și Stripe.
- Nu există `vercel.json`; repository-ul nu versioneză programarea cronurilor.
- Există legătură locală Vercel în `.vercel/project.json`, dar identificatorii și secretele nu sunt documentate sau expuse.
- Nu există `supabase/config.toml`; repository-ul nu demonstrează proiectul Supabase conectat și nici istoricul migrărilor aplicate.
- Cronurile main existente sunt: account deletion, booking notifications, cleanup, Notion sync, reminder, salon review invites și trial cleanup.
- Endpointurile cron cer `CRON_SECRET` și acceptă fie `Authorization: Bearer`, fie parametrul `secret`; absența secretului eșuează închis.
- Pe staging/preview, joburile de fundal sunt oprite implicit dacă `STAGING_BACKGROUND_JOBS_ENABLED` nu este activat.
- Webhookul Stripe Billing există separat de webhookul Resend marketing; acesta din urmă verifică semnătura furnizorului.
- Staging adaugă webhookuri Meta/TikTok și un endpoint WhatsApp placeholder, plus un cron de retention marketing.

### Ce nu poate fi confirmat din repository

- ce migrări sunt aplicate efectiv în bazele staging și production;
- dacă RLS/policies din runtime corespund fișierelor;
- dacă schedulerul extern rulează, cu ce frecvență și pentru ce hostname;
- dacă `CRON_SECRET`, webhook signing secrets și endpointurile sunt configurate corect;
- starea webhookurilor și retry-urilor din Stripe, Resend și furnizorii sociali;
- dacă staging are background jobs activate pentru QA;
- starea backupurilor/PITR și un restore test recent;
- accesibilitatea stabilă și health check-ul mediului staging.

Acestea sunt verificări manuale obligatorii în Supabase, Vercel/scheduler și dashboardurile furnizorilor înainte de prima migrare Phase 1.

## 5. Componente reutilizabile

| Componentă | Locație/referință | Evaluare |
|---|---|---|
| hold booking și rezervare concurentă | `lib/bookings/reservePendingHold.ts` | reutilizabil; limita comercială trebuie separată de validarea slotului |
| creare booking | `app/api/bookings/create/route.ts` | reutilizabil; toate intrările trebuie să treacă prin aceeași decizie |
| limita curentă booking | `lib/billing/checkBookingLimit.ts` | de retras în Phase 1, nu de folosit pentru anti-abuz |
| limite frizeri/plan | helpers billing și API-uri admin | reutilizabile numai după centralizare; astăzi sunt dispersate |
| Stripe Billing webhook | `app/api/billing/webhook/route.ts` | reutilizabil; trebuie protejat de catalog versionat și legacy |
| reviews salon | rutele și migrările inventariate în audit | reutilizabile pentru faza reviews; nu acoperă încă identitatea permanentă a frizerului |
| credit ledger | staging: `lib/integrations/credits.ts` și migrările integration foundation | model reutilizabil după extragere/review; nu este produs complet |
| usage/capabilities | staging: `lib/integrations/usage.ts`, `capabilities.ts` | abstracții reutilizabile, fără wiring complet |
| WhatsApp | staging webhook/provider foundation | placeholder; nu trimite, nu procesează statusuri și nu aplică cote |
| Super Admin | administrare/platform assistant existent | bază pentru read-only monitoring; controalele comerciale cer audit/roluri clare |

## 6. Matrice de implementare Frizeo 3.0

Legendă: `Complet` = funcționează în snapshotul auditat; `Parțial` = bază reutilizabilă; `Lipsă` = trebuie construit; `Neverificat` = necesită runtime/dashboard.

| Capabilitate | Stare | Observație |
|---|---|---|
| booking de bază | Complet | include hold și validări; nu este încă nelimitat pe Free |
| booking gratuit nelimitat | Lipsă | Phase 1 |
| catalog Frizeo 3.0 | Lipsă | actualul catalog are Free 1/80 bookings |
| entitlements centralizate/versionate | Lipsă | verificările sunt dispersate |
| protecție cohortă legacy | Lipsă | necesită snapshot și reguli |
| demo premium Free | Lipsă | parametri comerciali deschiși |
| credit ledger generic | Parțial, staging | append-only/idempotent; nu este conectat la billing/usage |
| solduri WhatsApp/SMS/Marketing AI | Lipsă | ledger separat per domeniu |
| WhatsApp tranzacțional | Lipsă | placeholder staging, fără provider flow complet |
| SMS existent | Parțial | funcționalitate existentă, dar modelul add-on nou lipsește |
| Stripe Billing | Complet pentru oferta curentă | schimbările Frizeo 3.0 și produsele noi lipsesc |
| recenzii salon | Complet pentru politica actuală | vezi auditul dedicat |
| recenzii frizer/vizită externă verificată | Lipsă | Phase 3 |
| identitate profesională permanentă | Lipsă | Phase 3 |
| marketplace salon existent | Parțial | `/frizerii` trebuie extins pentru frizeri individuali |
| Meta/TikTok/Google Business | Parțial, staging | proiect separat, runtime neverificat |
| Payments & Deposits | Conceptual | fără implementare, migrări sau Stripe changes |
| cron/scheduler staging | Neverificat | endpointuri există; programarea și env sunt externe |
| migrări staging aplicate | Neverificat | lipsește legătura/confirmarea DB |
| backup și restore | Neverificat | dashboard/runbook necesar |

## 7. Riscuri și blocaje

### Blocaje înainte de prima schimbare de date Phase 1

1. confirmarea migrărilor efectiv aplicate pe staging și diferența față de production;
2. snapshotul tenant/plan/subscription/beneficii legacy și reconcilierea cu Stripe;
3. inventarul tuturor căilor care aplică limita de booking și seat limits;
4. confirmarea backup/PITR și a procedurii de restore;
5. confirmarea că branch-ul Phase 1 nu include proiectul integrărilor.

### Decizii comerciale neblocante pentru începutul tehnic, dar blocante pentru activare

- Business 329 lei și beneficiile sale;
- maparea cotelor WhatsApp 300/900/1.500;
- funcțiile/durata/cotele demo Free;
- regulile pentru tenantul cu 4–5 frizeri care trece la Pro/Pro+;
- inventarul juridic exact al beneficiilor legacy.

### Riscuri majore

- Free 5 vs Pro 1/Pro+ 3 poate produce confuzie și downgrade-uri distructive dacă logica actuală rămâne;
- verificări de plan dispersate pot lăsa căi cu limita veche sau acces neautorizat;
- importul global din staging ar amesteca fundația Frizeo 3.0 cu integrări sensibile;
- ledgerul generic fără separarea domeniilor poate permite consum încrucișat;
- query-string secrets pentru cron pot ajunge în loguri; Bearer este preferat pentru configurări noi;
- costurile furnizorilor fără versiune/sursă pot produce marje false;
- declararea unei funcții „gata” doar din prezența codului poate masca lipsa env, webhook sau migrare.

## 8. Verificări manuale pentru staging

- Supabase: project ref, migration history, RLS/policies, extensions, backups/PITR, restore test;
- Vercel: branch mapping, environment variables ca prezență (nu valori), deployment health și logs;
- scheduler: lista joburilor, frecvențe, metode, host și ultimul rezultat;
- Stripe Test Mode: endpointuri webhook, evenimente/retry, products/prices/subscriptions de test;
- Resend: signing secret configurat și ultimul webhook valid;
- furnizori sociali: aplicații/scopes/token expiry numai în proiectul separat;
- staging QA: `STAGING_BACKGROUND_JOBS_ENABLED` și allowlisturile, fără a le activa în cadrul Phase 0.

## 9. Verdict Phase 0

- **DOCUMENTATION COMPLETE — YES**
- **STAGING FOUNDATION READY — NO** — codul oferă fundații, dar runtime-ul, migrările, joburile, webhookurile și backup/restore nu sunt confirmate; WhatsApp și wiringul creditelor sunt incomplete.
- **SAFE TO START PHASE 1 — YES** — numai cu P1.0, branch dedicat, staging, flags off și fără integrările protejate.
- **PRODUCTION UNCHANGED — YES** — Phase 0 a modificat exclusiv documentația locală/versionată.

## Phase 6 · 25 decembrie 2026 · PR #154 în lucru

Migrarea 20261225083829_phase6_commercial este în istoricul staging. Politica este dezactivată, cu buget zero. Testele SQL phase6_commercial și phase6_welcome au trecut în tranzacții anulate. Cele șapte drafturi sunt în marketing_email_templates, fără campanie. Înainte de schimbări existau patru trialuri legacy și o înregistrare activă, fără abonamente Stripe asociate în staging. Nu s-au modificat contractele istorice.

475 teste Node trecute și build webpack offline cu fonturile locale din cache. Datele externe din prerender nu au fost validate. Avertisment existent react-datepicker. Fără plăți Test reale sau benchmark cu furnizori. PR neintegrat. Detalii și limite în PHASE6_READINESS.md și PHASE6_ECONOMICS.md. Producția și Stripe Live au rămas neschimbate.

### Actualizare Stripe din 25 decembrie 2026

După verificările inițiale, API-ul Frizeo sandbox a confirmat prețurile, plata de 225 lei, scenariul de refuz și adăugarea unui loc. Vezi STRIPE_SETUP_GUIDE.md. Validarea aplicației cu tenant și webhook rămâne deschisă.

## Phase 6A — WhatsApp Business, 25 decembrie 2026

Decizie aprobată pentru staging. Fiecare salon folosește un număr propriu prin Embedded Signup. Fără expeditor central. Pilot exclusiv Demo Barber Salon. Arhitectura și limitele implementării sunt documentate în [WhatsApp](WHATSAPP_ARCHITECTURE.md). Activarea depinde de verificarea fluxului real.

### Reconciliere #155 peste #154

Baza comercială 82a2e10 rămâne independentă. Vercel a raportat succes pentru cele două heads inițiale. Zero subscriptions asociate cu Stripe în staging. API sandbox separat de E2E, vezi STRIPE_SETUP_GUIDE. Nu promova până la Checkout prin aplicație, replay semnat, cote, modificări de locuri, reînnoire, abandon, revenire Free și Connect.

Staging confirmă 20261225083829, 20261225092540 și 20261225172956. Migrarea whatsapp_qa_guards a fost aplicată în staging la versiunea 20261226063537. Fișierul a fost aliniat la versiunea înregistrată fără schimbarea SQL. Testul SQL a trecut cu rollback înainte de grant. Un lot de 20, zero conexiuni și mesaje. Baza curată rămâne de testat. Confirmarea automată este limitată la fluxul public fără plată, fără email și cu SMS dezactivat pentru QA. Nu declara validate live conectarea, notificările, webhookul, contul de review sau Coexistence. Vezi WHATSAPP_TEST_PLAN.

### 28.12.2026 — Phase 6A Meta Direct, PR #155

Frizeo Messaging apare Published. Proprietarul confirmă ambele aprobări WhatsApp. Pe Preview 3441857, Meta messages v27.0 este Subscribed. Testul sintetic a ajuns la /api/webhooks/whatsapp la 21:53:10 ora României, POST 200 în Vercel. Cele patru șabloane Utility ro sunt în evaluare. Utilizatorul Frizeo Messaging QA (Employee) are trei active de test. Emiterea tokenului este condiționată de verificarea contului Meta. Nicio migrare de număr, nicio autorizare pentru costuri reale.

30 teste WhatsApp trecute. Testul SQL wa_qa pe Supabase Staging a verificat rezervarea, decontarea unică, evenimente repetate și inversate, refuz pentru identificatori incorecți, STOP și protecția tabelelor. După rollback, 20 credite disponibile și zero mesaje. Mai trebuie verificată livrarea reală și corelarea WAMID cu ledgerul. Pilot închis comercial.

### 29.12.2026 — Meta Direct, Preview #155

Token System User fără expirare programată emis după verificare, cu cele două permisiuni WhatsApp. Secret izolat pe branch-ul PR #155. Redeploy 7MZH2TwmHeooxbRdJDvVPmaoz1Dp la 3b163fb Ready. Verificarea Frizeo a expeditorului și hello_world a reușit (08:26:20 ora României). Meta raportează 141006. Prima asociere a răspuns 409, cu zero conexiuni în staging. Evenimentul sintetic messages pe 3b163fb a returnat HTTP 200 la 28.12, 22:07:23. Separat, încărcarea artefactelor Sentry din build raportează 401.

Pe a30774e, Preview 9QCFezPNUo47TBDKfkpsTC5hpWiX, 08:36:04 EET, Frizeo a confirmat abonarea prin GET subscribed_apps și a asociat expeditorul de test în Demo Barber (HTTP 200). Prima încercare de POST pe versiunea intermediară a avut rezultat incert. Citirea ulterioară a evitat repetarea POST. La 08:37:31, evenimentul sintetic messages v27.0 a primit HTTP 200 în logurile Vercel. Staging confirmă perechea QA, referința la secret, enabled=false, zero mesaje și consimțăminte, sold 20. Șabloanele românești au revenit PENDING UTILITY inclusiv după asociere. 141006 persistă. Limita hello_world este separată. Nu există validare de livrare reală, WAMID tranzacțional sau debit real. Nu rula testul SQL inițial wa_qa.sql pe tenantul deja asociat. 33 teste WhatsApp, ESLint țintit și TypeScript au trecut.

29.12.2026 · PR #155. Pilot Preview cu Embedded Signup v4, Coexistence condiționat de verificarea Meta, expeditor și consimțământ per salon, patru evenimente și decontare separată Meta Direct. Migrarea whatsapp_direct aplicată exclusiv pe Staging. După migrare, expeditor oprit, 20 credite QA, zero încercări și zero notificări scadente. Cele patru șabloane Utility sunt încă în evaluare pe WABA de test. Validarea Coexistence, facturarea reală, programarea jobului Preview și recepția Utility rămân deschise. Vezi WHATSAPP_TEST_PLAN.md.
