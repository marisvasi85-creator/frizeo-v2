# Audit comercial și tehnic Frizeo — abonamente și credite

**Data auditului:** 13 decembrie 2026
**Ramură principală auditată:** `main` — `89b134488dd420d6c805d80ba40ea48da88a9748`
**Ramură de dezvoltare auditată:** `origin/staging` — `1d84b7cb4978bfb6b533e4f381f4e4b4b197a1eb`
**Scop:** analiză statică a codului, migrărilor și documentației, completată cu prețuri publice oficiale disponibile la data auditului.
**Direcție comercială evaluată:** booking, marketplace, profiluri publice și recenzii gratuite; monetizare prin abonamente premium și credite la nivel de salon.

## 1. Rezumat executiv

Modelul actual Frizeo este centrat pe abonament per salon (`tenant_id`) și conține patru planuri: Free, Pro, Pro+ și Custom. Free limitează salonul la 80 de programări pe lună și un frizer activ; Pro și Pro+ oferă programări nelimitate, limite AI mai mari, SMS reminder și diferențiere prin numărul de frizeri/invitații. Prețurile declarate în cod sunt 0 lei, 79 lei și 199 lei pe lună; Custom este negociat.

Noua direcție comercială este compatibilă cu arhitectura de tenancy: abonamentul, planul, consumul SMS/AI și ledgerul experimental de credite sunt deja sau pot fi asociate cu `tenant_id`. Nu este necesar un portofel per frizer.

Pe `staging` există o fundație tehnică solidă pentru credite:

- `credit_ledger` append-only și tenant-scoped;
- granturi incluse, cumpărate, ajustări, reversări și debite;
- idempotency key per tenant;
- loturi cu expirare și consum în ordinea expirării;
- debit atomic, cu lock per tenant și refuz la sold insuficient;
- `usage_ledger` cu provider, model, unități, tokeni, credite și cost estimat.

Această fundație este însă **incompletă comercial și operațional**: nu este conectată la Stripe, planuri sau funcțiile costisitoare; nu există cumpărare de pachete, grant lunar, rezervare/settlement, refund de credite, UI de sold, administrare sau reconciliere. În afara testelor și helperelor, aplicația nu apelează debitul și nu scrie în `usage_ledger`.

Recomandarea principală este:

1. eliminați limita de booking din toate căile de creare, dar păstrați protecțiile anti-abuz și concurență;
2. păstrați un singur wallet per salon;
3. reutilizați ledgerul de staging, extins cu sursa grantului, legături Stripe, rezervare/settlement și expirări explicite;
4. păstrați funcțiile cu cost marginal foarte mic și valoare de bază gratuite: booking, marketplace, profil și recenzii;
5. mutați SMS, generări AI și acțiuni media costisitoare pe credite;
6. păstrați funcțiile de administrare/automatizare/analytics/integrări ca entitlement premium, separat de costul consumabil;
7. acordați lunar credite printr-un eveniment idempotent bazat pe factura Stripe plătită, nu prin cron calendaristic;
8. vindeți top-up-urile prin Checkout `mode=payment`, cu creditare numai după webhook verificat.

## 2. Metodă și limite

### 2.1 Ce este demonstrat

Constatările despre implementare provin din codul celor două referințe Git, fără checkout sau modificarea ramurilor. Au fost inspectate rutele, migrările, funcțiile de billing, integrările, contoarele și documentația tehnică.

### 2.2 Ce nu este demonstrat

Existența codului sau a unei migrări nu dovedește că aceasta este activă în staging ori production. Nu au fost accesate dashboardurile Supabase, Stripe, Vercel, SMSO, Resend, OpenAI, Google sau Meta. Necesită verificare manuală:

- migrările aplicate și driftul real al schemelor;
- produsele și Price IDs din Stripe, moneda, taxele și prețurile live;
- planul comercial și consumul real la fiecare furnizor;
- variabilele de mediu și modelele AI efectiv configurate;
- volumul real per funcție, retries, rate de eroare și costurile facturate;
- contracte, discounturi, TVA, curs valutar și prețuri negociate;
- funcțiile/gate-urile activate per tenant în staging.

Nu s-au rulat suite complete de teste și nu s-a modificat aplicația, baza de date, Stripe sau infrastructura.

## 3. Inventarul funcțional

### 3.1 Implementat pe `main`

#### Booking și operare

- booking public cu hold temporar, validare disponibilitate și protecție la suprapuneri;
- servicii, prețuri și durată per frizer;
- program săptămânal, pauze, zile speciale, vacanțe și timp minim înainte de booking;
- anulare și reprogramare prin token;
- reguli de acces pentru clienți noi/existenți;
- calendar administrativ, rapoarte și istoric;
- Google Calendar per frizer;
- notificări tranzacționale prin email și SMS;
- plan limit check pe căile publice și pe asistentul administrativ.

#### Marketplace și reputație

- director public de saloane `/frizerii`, pagini de oraș, hartă și filtre pe servicii;
- pagină publică de salon și pagină individuală de booking;
- profiluri cu avatar, bio, social media, locație și servicii;
- SEO, canonical, sitemap și date structurate;
- recenzii verificate pentru salon și frizer;
- invitații automate/manuale pentru recenzii, răspuns owner, raportare și moderare.

#### Administrare și creștere

- owner/manager/barber, invitații și limite de locuri;
- dashboard, rapoarte, notificări și billing;
- Marketing AI pentru texte, cu fallback local și istoric;
- asistent pentru salon și asistent de platformă;
- Frizeo Email: contacte, segmente, template-uri, campanii, automatizări și analytics;
- Marketing AI share kit și QR pentru linkul de booking;
- testimoniale, analytics, lifecycle emails și notificări;
- conturi, ștergere cont, refund administrativ și facturi fiscale.

### 3.2 Implementat sau în dezvoltare numai pe `staging`

Staging adaugă fundația Frizeo 2.0 pentru:

- capabilități per tenant, implicit închise;
- conexiuni OAuth și tokenuri criptate într-o schemă privată;
- destinații Meta, Google Business, TikTok și WhatsApp;
- campanii, asseturi și publish jobs;
- webhook receipts deduplicate;
- `usage_ledger` și `credit_ledger`;
- OAuth și publicare Meta, protejate pentru staging și kill switches;
- Google Business OAuth/destinații și fluxuri mock/live pregătite;
- TikTok Login Kit, drafturi și teste de publicare în staging;
- controale DPA, retenție marketing și callbackuri de review/deauthorize.

### 3.3 Incomplet sau planificat

- integrarea planurilor comerciale cu `tenant_capabilities`;
- utilizarea efectivă a creditelor în funcții;
- scrierea efectivă în `usage_ledger`;
- credit checkout, pachete și top-up;
- granturi lunare și promoționale automate;
- UI sold/istoric și administrare financiară a creditelor;
- rezervare, settlement și refund pentru operații externe cu rezultat incert;
- adapter generic complet pentru furnizori; contractul generic întoarce `not_implemented`;
- WhatsApp publishing real;
- activarea integrărilor staging în production;
- funcțiile Studio din capability list: hair preview, recreate, mirror, before/after, portfolio;
- generare AI de imagini: nu a fost identificat un flux production pe `main`;
- marketplace individual complet și identitate profesională globală, conform auditului de marketplace separat.

Repere staging: `supabase/migrations/20261005071701_frizeo_v2_integration_foundation.sql`; `20261005085530_frizeo_v2_integration_integrity.sql`; `20261005115158_frizeo_v2_credit_balance_fail_closed.sql`; `lib/integrations/capabilities.ts`; `lib/integrations/providers/contract.ts`; `docs/FRIZEO_V2_INTEGRATION_FOUNDATION.md`.

## 4. Planurile, prețurile și beneficiile actuale

### 4.1 Catalog declarat în aplicație

| Plan | Preț declarat | Frizeri | Booking | Marketing AI | SMS | Echipă |
|---|---:|---:|---:|---:|---|---|
| Free | 0 lei/lună | 1 activ | 80/lună | 3 generări/zi | nu | fără invitații |
| Pro | 79 lei/lună | 1 | nelimitat | 20/zi | reminder | fără invitații |
| Pro+ | 199 lei/lună | până la 3 | nelimitat | 50/zi | reminder | invitații în limita locurilor |
| Custom | negociat | personalizat/nelimitat | nelimitat | limită configurabilă | reminder + extins la cerere | personalizat |

Trialul este 30 zile: independentul primește Pro, salonul Pro+. După trial, aplicația revine la Free.

Repere: `lib/legal/company.ts::LEGAL_PRICING`; `supabase/migrations/20260622_plans_pricing.sql`; `20260723_pricing_sms_reminder_only.sql`; `lib/marketing-ai/limits.ts`.

### 4.2 Sursa de adevăr și discrepanțe

- UI-ul public are valori hardcodate în `LEGAL_PRICING`.
- baza păstrează `plans.price`, `max_barbers` și `max_bookings_per_month`;
- migrarea inițială a setat Pro 59 lei și Pro+ 129 lei, iar migrarea ulterioară le-a actualizat la 79/199;
- Stripe nu folosește valoarea `plans.price`, ci Price IDs din `STRIPE_PRICE_PRO` și `STRIPE_PRICE_PRO_PLUS`;
- de aceea există trei surse care trebuie reconciliate: cod public, tabelul `plans`, Stripe Dashboard.

**Verificare manuală obligatorie:** prețul, moneda, recurența, tax behavior și starea active/archive pentru produsele și Price IDs Stripe. Nu trebuie presupus că 79/199 din cod corespund obiectelor Stripe live.

### 4.3 Beneficii verificate în cod

- limita de booking: `checkBookingLimit()`;
- limita și invitațiile pentru frizeri: `getBarberLimitState()` și `planAllowsBarberInvites()`;
- SMS reminder: `planAllowsSms()`;
- SMS booking/cancel/reschedule: `planAllowsExtendedSms()`, numai Custom;
- Marketing AI: `getMarketingAILimitForPlan()`;
- entitlement activ numai pentru `active`/`trialing`; restanțele pierd beneficiile plătite.

Nu există un catalog generic de entitlements. Regulile sunt dispersate în funcții și condiții de UI/API, ceea ce face schimbarea comercială predispusă la inconsistențe.

## 5. Integrarea Stripe

### 5.1 Implementare curentă

**Demonstrat:**

- numai Pro și Pro+ se cumpără online;
- Checkout este `mode=subscription`, o singură cantitate, cu billing address și tax ID;
- salonul este asociat prin `tenant_id` în metadata de Checkout și Subscription;
- Price ID este luat din environment;
- upgrade/downgrade pe abonamentul existent folosește proration;
- Customer Portal este disponibil separat;
- webhookul verifică semnătura;
- evenimente gestionate: checkout finalizat, subscription update/delete, invoice paid/failed/action required, refund/charge refunded;
- `syncStripeSubscription()` mapează Price ID → plan, sincronizează perioada/statusul și revine la Free la anulare;
- invoice paid emite și factura fiscală prin integrarea FGO;
- există reconciliere/refund administrativ cu audit.

Repere: `app/api/billing/checkout/route.ts`; `app/api/billing/webhook/route.ts`; `lib/billing/stripeCheckout.ts`; `lib/billing/changeSubscriptionPlan.ts`; `lib/billing/syncStripeSubscription.ts`; `lib/billing/stripePrices.ts`; `lib/billing/subscriptionRefund.ts`.

### 5.2 Puncte bune reutilizabile

- asocierea Stripe–salon este deja corectă pentru noua direcție;
- webhook signature și sincronizarea server-side;
- metadata tenant/plan;
- idempotency naturală pentru starea abonamentului;
- tratarea restanțelor și a statusurilor;
- customer reuse și eliminarea customer IDs stale;
- audit pentru refund.

### 5.3 Lipsuri pentru credite

- nu există produse/Prices pentru pachete de credite;
- webhookul ignoră Checkout `mode=payment`;
- nu există tabel de mapare Price → număr credite/valabilitate;
- nu există legătură între grant și `checkout_session`, `payment_intent`, `invoice` sau `invoice_line_item`;
- nu există protecție specifică împotriva dublului grant la retry/replay;
- nu există refund/chargeback care să retragă credite rămase și să gestioneze soldul deja consumat;
- `invoice.paid` nu acordă credite lunare;
- nu există comportament explicit la upgrade, downgrade, trial, pause sau anulare.

### 5.4 Cost Stripe verificabil

La data auditului, pagina oficială Stripe România indică pentru plăți online standard **1,5% + 1 leu** per tranzacție pentru carduri EEA standard, 2,8% + 1 leu pentru carduri EEA premium și 3,15% + 1 leu pentru carduri internaționale; conversia valutară poate adăuga 2%. Acestea sunt tarife publice, nu dovada contractului Frizeo. Sursa: [Stripe România — pricing](https://stripe.com/en-ro/pricing).

Consecință comercială: pachetele foarte mici de credite sunt ineficiente din cauza componentei fixe de 1 leu; trebuie stabilită o valoare minimă de top-up pe baza contractului și TVA-ului real.

## 6. Sistemul de credite și usage ledger de pe staging

### 6.1 Schema actuală

`credit_ledger`:

- `tenant_id` obligatoriu;
- tipuri: `included_grant`, `purchased_grant`, `debit`, `adjustment`, `reversal`;
- `amount` semnat și constrângeri per tip;
- `idempotency_key` unică per tenant;
- `expires_at`, `note`, `created_by`, `created_at`.

`usage_ledger`:

- tenant și user;
- feature, provider, model;
- units, input/output tokens;
- credits used;
- estimated cost în unitate monetară minoră și currency.

RLS este activ, accesul este revocat public/anon/authenticated și acordat `service_role`. Funcțiile de sold/debit sunt în schema `private`, `SECURITY DEFINER`, cu `search_path` gol și grant explicit numai pentru `service_role`.

### 6.2 Algoritm și concurență

`private.apply_credit_debit`:

- cere o sumă pozitivă;
- blochează tranzacțional per tenant prin advisory lock;
- returnează intrarea existentă pentru aceeași idempotency key;
- calculează soldul și refuză `insufficient_credits`;
- scrie debitul negativ atomic.

`private.credit_balance` tratează creditele ca loturi și consumă lotul care expiră cel mai devreme. Varianta `fail_closed` ridică `inconsistent_credit_ledger` dacă un debit/ajustare negativă nu poate fi acoperită la momentul său, astfel încât un grant ulterior nu ascunde inconsistența.

### 6.3 Ce poate fi reutilizat

| Componentă | Evaluare |
|---|---|
| Ledger append-only | Reutilizabil |
| Wallet per tenant | Exact direcția dorită |
| Tipuri de grant/debit | Reutilizabile, cu metadate suplimentare |
| Idempotency | Reutilizabilă |
| Expirare pe loturi | Reutilizabilă |
| Debit atomic și lock | Reutilizabil |
| Usage ledger | Reutilizabil ca schemă de observabilitate |
| Checkout/credit purchase | Lipsește |
| Grant lunar | Lipsește |
| Rezervare/settlement | Lipsește |
| Refund/chargeback | Lipsește |
| UI și administrare | Lipsesc |
| Integrare cu funcții | Lipsește |

### 6.4 Probleme care trebuie rezolvate

1. **Debit simplu versus operații externe.** Pentru AI/publishing/SMS este nevoie de `reserve → settle/release`, nu doar debit după sau înainte. Un timeout poate ascunde un rezultat reușit.
2. **Legătura consum–usage.** Debitarea și `usage_ledger` trebuie să fie legate prin `usage_id`/`operation_id`, ideal în aceeași tranzacție pentru rezervare.
3. **Proveniența grantului.** Ledgerul nu are coloane structurate pentru plan, billing period, invoice, checkout, promo campaign sau admin reason; `note` nu este suficient pentru reconciliere.
4. **Granturi lunare.** Trebuie acordate idempotent pe `invoice.paid` sau pe activarea trialului, cu cheie deterministă.
5. **Top-up/refund.** Grantul trebuie legat de plata Stripe; refundul nu trebuie să creeze sold negativ necontrolat dacă creditele au fost deja consumate.
6. **Expirare.** Trebuie decis dacă lunar inclus expiră la finalul ciclului, creditele cumpărate nu expiră sau au termen legal/comercial, iar promoțiile au expirare explicită.
7. **Sold performant.** Calculul reia întregul ledger; la scară sunt necesare indexuri adecvate și eventual un projection/cache verificabil, fără a pierde ledgerul ca sursă de adevăr.
8. **RLS/UI.** Ownerul poate avea nevoie de citire tenant-scoped prin view/RPC sigură; nu trebuie expuse funcțiile de mutație în Data API.

Repere: migrările staging menționate anterior; `lib/integrations/credits.ts::creditBalance`; `lib/integrations/usage.ts::monthlyUsageCost`.

## 7. Funcționalități cu cost direct

### 7.1 SMS

**Furnizor identificat:** SMSO, prin `https://app.smso.ro/api/v1/send`. Fiecare încercare este logată în `sms_sends`, inclusiv tipul, tenantul, bookingul, statusul și răspunsul trunchiat.

Tipuri: booking, reminder, reschedule, cancel și access request. Pro/Pro+/trial permit reminder; Custom permite tipurile extinse.

Preț public verificabil SMSO: de la **0,035 EUR/SMS** pentru mesaj de 160 caractere, fără diacritice/caractere speciale și fără TVA; pachetele mai mari au preț unitar mai mic. Sursa: [SMSO — prețuri și pachete](https://www.smso.ro/preturi-si-pachete-sms-2/).

**Verificare manuală:** contractul Frizeo, balanța SMSO, senderul `4`, segmentarea mesajelor Unicode/lungi, costul efectiv per destinație și retries. Un mesaj poate costa mai mult de o unitate dacă este segmentat; codul actual contabilizează trimiterea, nu segmentele facturate.

### 7.2 Email tranzacțional

Bookingurile, invitațiile, reminder-ele și recenziile folosesc Nodemailer/SMTP cu provider determinat din `EMAIL_HOST`. Furnizorul și tariful nu pot fi demonstrate din repository.

**Verificare manuală:** provider SMTP, plan, limite, tarif, bounce/retry și cost de attachments/ICS.

### 7.3 Frizeo Email / marketing email

**Furnizor identificat:** Resend. Sunt implementate campanii, contacte, segmente, delivery analytics și webhookuri.

Pagina publică Resend arată planuri cu cote și overage; exemplul oficial pentru Pro este 50.000 emailuri/lună la 20 USD, cu overage de 0,90 USD per bloc de 1.000 în exemplul publicat. Costul contractual Frizeo și setarea pay-as-you-go trebuie verificate. Surse: [Resend pricing](https://resend.com/pricing), [Resend pay-as-you-go](https://resend.com/changelog/pay-as-you-go-pricing).

Emailul tranzacțional de booking nu folosește neapărat Resend; cele două canale trebuie măsurate separat.

### 7.4 AI text

**Furnizori suportați:** OpenAI, Google Gemini sau fallback template local.

Modele implicite din cod:

- OpenAI: `gpt-4o-mini`;
- Gemini: `gemini-3.1-flash-lite`;
- template: `built-in`, fără apel AI extern;
- asistenții pot folosi modele suprascrise prin environment și au aceleași familii OpenAI/Gemini.

Marketing AI generează trei variante într-un singur apel și contorizează clickul/batchul ca o generare, nu tokenii. Limitele sunt zilnice per tenant. Template fallback nu consumă limita.

Prețuri oficiale la data auditului:

- `gpt-4o-mini`: pagina modelului indică **0,15 USD/1M tokeni input**, 0,075 USD cached input și **0,60 USD/1M tokeni output**; aliasul este marcat deprecated, deci migrarea modelului trebuie planificată. Sursa: [OpenAI — GPT-4o mini](https://developers.openai.com/api/docs/models/gpt-4o-mini).
- `gemini-3.1-flash-lite`: free tier disponibil; paid tier **0,25 USD/1M tokeni input text/image/video** și **1,50 USD/1M tokeni output**, inclusiv thinking tokens. Sursa: [Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing).

**Limită critică:** codul nu persistă token usage sau costul apelurilor actuale. Numărul de generări nu este suficient pentru marjă, deoarece promptul, istoricul și tool rounds diferă. Modelele efective din environment și billing tier trebuie verificate manual.

### 7.5 Imagini și media

Pe `main` există upload de avatar, logo, galerie și testimoniale în Supabase Storage. Pe staging apar asseturi de publicare Meta/TikTok/Google Business. Nu a fost identificată o generare AI de imagini activă; capabilitățile Studio sunt planificate.

Costurile Supabase publice la data auditului, peste cota planului, includ aproximativ **0,0213 USD/GB/lună storage**, **0,09 USD/GB egress necached**, **0,03 USD/GB cached egress** și 5 USD/1.000 transformări peste cota inclusă pe Pro. Surse: [Supabase Storage pricing](https://supabase.com/docs/guides/storage/pricing), [Supabase pricing](https://supabase.com/pricing).

**Verificare manuală:** planul organizației, spend cap, usage per proiect, mărimea bucketurilor, egress, transformări și retenția asseturilor temporare.

### 7.6 Integrări și publicare socială

Meta, TikTok și Google Business pot avea cost API direct zero pentru operațiile standard, dar repository-ul și documentația oficială inspectată nu oferă un tarif unitar stabil aplicabil Frizeo. Există costuri indirecte: stocare/egress media, compute, retries, moderare, mentenanță și eventual audit/app review.

WhatsApp este numai fundație pe staging. Costul depinde de produsul Meta/Business Solution Provider, țară și template; trebuie verificat înainte de definirea creditelor.

### 7.7 Stripe, Supabase și infrastructură

Pe lângă fee-ul Stripe per plată, Supabase produce costuri variabile pentru database size, egress, storage, Auth MAU, Functions și compute. Acestea sunt costuri de platformă, nu trebuie neapărat expuse ca un credit per acțiune, dar trebuie incluse în marja abonamentului.

## 8. Limitarea consumului existent

| Funcție | Limitare actuală | Contorizare | Problemă pentru noul model |
|---|---|---|---|
| Booking | 80/lună Free | count bookings | trebuie eliminată |
| Frizeri | 1/1/3/custom | active + invitații pending | poate rămâne entitlement premium |
| Marketing AI | 3/20/50/∞ pe zi | rând per click/batch | trebuie înlocuit/completat cu credite și usage real |
| SMS | gate de plan/tip | `sms_sends` per încercare | nu măsoară segmente/cost facturat |
| Email tranzacțional | fără limită comercială | dispersat/outbox | necesită metrică de volum/cost, dar poate rămâne gratuit |
| Marketing email | mecanisme campanie/provider | delivery events | trebuie stabilit dacă premium, credite sau ambele |
| Integrări staging | capability flags/kill switches | publish jobs | fără credit debit/usage ledger |
| Storage | validări upload | usage furnizor | fără cote per tenant |

## 9. Clasificarea comercială propusă

Principiu: **entitlement-ul răspunde „poate folosi funcția?”, creditul răspunde „cât consum plătit poate produce?”** O funcție premium poate consuma credite; cele două concepte nu trebuie amestecate.

### 9.1 Gratuit

- booking nelimitat, hold, anulare și reprogramare;
- servicii, program, calendar de bază și pagină de booking;
- marketplace, profil public, SEO de bază și recenzii;
- emailuri tranzacționale esențiale;
- un nivel de bază pentru echipă, conform deciziei comerciale privind locurile;
- securitate, export/ștergere cont și funcții legale;
- QR/link booking.

Bookingul gratuit nu înseamnă consum necontrolat: rate limiting, anti-spam, retenție și fair-use rămân obligatorii.

### 9.2 Premium prin abonament

- mai mulți frizeri/locații și management avansat de echipă;
- analytics, rapoarte și exporturi avansate;
- automatizări, recall/fill, segmentare și campanii;
- Google Calendar avansat/sincronizări și eventual integrări externe;
- publicare socială și management destinații;
- personalizare/branding extins;
- asistent administrativ AI și instrumente de platformă accesibile salonului;
- suport, SLA și funcții Custom.

### 9.3 Consumabile prin credite

- SMS trimis, ideal per segment facturat;
- generare AI text, tarifată pe acțiune stabilă sau pe clase de consum;
- viitoare generare/editare AI de imagini;
- procesare media costisitoare;
- WhatsApp template/message dacă furnizorul facturează per mesaj/conversație;
- eventual campanii email peste o cotă inclusă, numai după măsurarea costului și UX-ului;
- acțiuni externe cu cost clar și repetabil.

Nu este recomandată creditarea bookingului, recenziei, vizualizării marketplace, uploadului obișnuit sau publicării Meta/Google fără cost marginal demonstrat.

### 9.4 Viitoare/experimental

- Studio hair preview/recreate/mirror/before-after;
- portofoliu AI;
- WhatsApp publishing;
- marketplace promotions/boosts;
- reclame plătite și bugete media;
- integrarea unui model profesional global;
- cost-based routing între furnizori AI.

## 10. Arhitectura minimă recomandată pentru credite

### 10.1 Model conceptual

```mermaid
flowchart LR
  S[Salon / tenant] --> W[Wallet logic]
  P[Plan premium] -->|invoice.paid| G[Grant lunar]
  T[Top-up Stripe] -->|payment succeeded| G2[Grant cumpărat]
  A[Admin/campanie] --> G3[Grant promoțional]
  G --> L[(credit_ledger)]
  G2 --> L
  G3 --> L
  F[Funcție consumabilă] --> R[Rezervare]
  R --> L
  R --> X[Furnizor extern]
  X -->|succes| U[(usage_ledger + settlement)]
  X -->|eșec sigur| V[Release/reversal]
  X -->|rezultat incert| Q[Reconciliere]
```

### 10.2 Extensii minime de date

Păstrați `credit_ledger`, dar adăugați sau legați:

- `credit_products`: cod, Price ID Stripe, credits, preț/monedă, activ, valabilitate;
- `plan_credit_allowances`: plan/price/version, credite pe ciclu, expirare;
- `credit_operations`: id, tenant, feature, stare `reserved/settled/released/uncertain`, credits, idempotency key, provider reference;
- metadate structurate pe ledger: `source_type`, `source_id`, `billing_period_start/end`, `operation_id`;
- `usage_ledger.operation_id`, cost real/estimat, quantity și provider event ID;
- opțional `credit_balance_projection`, actualizat tranzacțional, pentru citire rapidă.

Nu este obligatoriu un tabel separat `wallets`; `tenant_id` este wallet key. Un tabel poate fi util doar pentru status/currency/version/locking, nu ca sursă unică de sold.

### 10.3 Grant lunar inclus

- se acordă după `invoice.paid`, numai dacă factura corespunde abonamentului și perioadei;
- idempotency key: de exemplu `subscription_allowance:{invoice_id}:{plan_version}`;
- expirarea trebuie să urmeze o regulă comercială explicită: recomandat la finalul perioadei sau după o scurtă grație;
- upgrade-ul mid-cycle: fie grant diferențial proratat, fie grantul nou din ciclul următor; decizia trebuie documentată;
- downgrade/anulare: nu șterge istoricul; creditele incluse expiră conform lotului;
- trial: grant separat, limitat și nereînnoibil, dacă se dorește.

### 10.4 Credite cumpărate

- Stripe Checkout `mode=payment`;
- produse/Prices distincte și mapare server-side, nu număr de credite primit de la client;
- grant numai în webhook verificat (`checkout.session.completed` cu payment status paid sau `payment_intent.succeeded`), idempotent după ID-ul Stripe;
- creditele cumpărate trebuie diferențiate de cele incluse și promoționale;
- refundul creează o ajustare/reversal auditată; dacă lotul a fost consumat, politica de sold negativ/blocare trebuie stabilită;
- pachetul minim trebuie să țină cont de fee-ul fix Stripe.

### 10.5 Credite promoționale

- `entry_type` poate rămâne `adjustment`, dar este preferabil un tip explicit `promotional_grant`;
- obligatoriu campaign/reason, creator, aprobare, expirare și idempotency;
- operație disponibilă numai platform admin, nu owner de salon;
- fără editarea sau ștergerea ledgerului.

### 10.6 Flux consumabil

1. autentificare și autorizare tenant;
2. verificare entitlement premium, dacă funcția este premium;
3. calcul server-side al creditelor;
4. rezervare atomică/idempotentă;
5. apel furnizor;
6. settlement și usage real la succes;
7. release dacă eșecul este sigur;
8. stare `uncertain` și reconciliere dacă furnizorul poate fi reușit în ciuda timeoutului;
9. răspuns UI cu sold/consum, fără a expune costul intern dacă nu este dorit.

### 10.7 Securitate și RLS

- toate tabelele publice cu RLS;
- mutațiile de credit numai prin server/service role și funcții private;
- owner/manager poate primi doar citire tenant-scoped a istoricului sanitizat;
- funcțiile `SECURITY DEFINER` trebuie să rămână în schema neexpusă, cu `search_path` fix și EXECUTE revocat din PUBLIC;
- nicio sumă, tenant sau Price ID nu trebuie acceptată ca adevăr de la browser;
- webhooks cu semnătură, evenimente deduplicate și audit;
- separare strictă între credit ledger financiar și usage analytics.

## 11. Eliminarea limitei de programări

### 11.1 Zone afectate

`checkBookingLimit()` este folosit în:

- rezervarea holdului public;
- confirmarea bookingului;
- asistentul administrativ `createBooking`;
- UI-ul billing și mesajele de trial/free;
- marketing/pricing și documentație;
- unele automatizări care segmentează după numărul de bookinguri, dar acestea nu sunt neapărat enforcement.

Repere: `lib/billing/checkBookingLimit.ts`; `lib/bookings/reservePendingHold.ts`; `app/api/bookings/create/route.ts`; `lib/assistant/tools/createBooking.ts`; `app/admin/billing/page.tsx`; `lib/legal/company.ts`.

### 11.2 Impact tehnic

- eliminarea gate-ului este simplă conceptual, dar trebuie făcută în toate căile;
- coloana `max_bookings_per_month` poate rămâne temporar pentru compatibilitate, fără enforcement;
- mesajele „Free limit reached” și upgrade prompts trebuie eliminate;
- bookingurile suplimentare cresc emailurile, DB/storage/egress și eventual SMS-urile; SMS nu trebuie trimis gratuit din inerție;
- rate limiting și protecția împotriva boturilor trebuie păstrate/întărite;
- trebuie monitorizate booking attempts, successful bookings și cost per tenant pentru detectarea abuzului.

### 11.3 Impact comercial

- Free devine mult mai valoros și reduce motivul actual de upgrade;
- diferențierea trebuie mutată pe echipă, automatizare, analytics, integrări și credite incluse;
- comunicarea trebuie să spună clar că bookingul și marketplace-ul rămân gratuite, iar mesajele/AI sunt consumabile;
- clienții existenți care plăteau în principal pentru nelimitare pot percepe pierdere de valoare; este necesar grandfathering sau credite/beneficii compensatorii.

## 12. Migrarea abonaților existenți

### 12.1 Principii

1. Niciun salon nu pierde accesul la booking.
2. Nu schimbați automat prețul Stripe fără comunicare și bază contractuală.
3. Păstrați `stripe_subscription_id` și Customer; schimbați Price numai prin flux controlat.
4. Acordați beneficii/credite pe tenant, nu pe barber.
5. Migrarea trebuie să fie idempotentă și reversibilă operațional.

### 12.2 Variante comerciale

**Varianta recomandată:** păstrați temporar Pro/Pro+ ca planuri legacy la prețul actual, dar înlocuiți beneficiul „booking nelimitat” cu credite lunare și funcții premium. La reînnoire sau după o perioadă comunicată, migrați către noile Prices.

Alternative:

- grandfathering permanent al prețului și creditelor;
- migrare la produse noi la următoarea reînnoire;
- anulare/recontractare, cea mai riscantă pentru churn și efort.

### 12.3 Pași recomandați

1. inventar Stripe live: customers, subscriptions, Prices, statuses, currency, discounts și trials;
2. segmentare: Free, app trial fără Stripe, Pro, Pro+, Custom, past_due/canceled;
3. definirea planurilor noi și creditelor incluse;
4. Price versioning: nu reutilizați semantic un Price vechi pentru o ofertă nouă;
5. backfill de allowance/version per tenant;
6. grant inițial promoțional/compensatoriu, idempotent;
7. comunicare și acceptare contractuală unde este necesar;
8. migrare pe cohortă, cu reconciliere webhook–DB;
9. monitorizare churn, cost, solduri și suport;
10. dezactivarea vechilor gates numai după verificarea tuturor căilor de booking.

### 12.4 Cazuri speciale

- `past_due`/`unpaid`: bookingul rămâne gratuit, dar premium și granturile lunare se suspendă;
- Custom: contract/manual mapping și credite negociate;
- trial fără Stripe: allowance trial intern, fără a simula invoice;
- refund: nu revoca bookingul; tratează numai premium/credite;
- salon peste limita de frizeri: nu dezactiva automat oameni la schimbarea bookingului; politica de seats trebuie decisă separat.

## 13. Matrice recomandată de produs

| Funcție | Free | Premium | Credite | Observație |
|---|---:|---:|---:|---|
| Booking nelimitat | Da | Da | Nu | direcție asumată |
| Marketplace/profil/recenzii | Da | Da | Nu | motor de achiziție organică |
| Email tranzacțional esențial | Da | Da | Nu | fair-use/anti-abuz |
| SMS | Acces la cumpărare | Da | Da | fiecare trimitere consumă |
| Marketing AI text | Demo/fallback opțional | Da | Da | premium gate + consum |
| Asistent administrativ AI | Nu sau limitat | Da | Posibil | măsurați tokenii întâi |
| Mai mulți frizeri | Decizie business | Da | Nu | seat entitlement |
| Analytics avansat | Nu | Da | Nu | valoare SaaS, cost mic |
| Automatizări/recall/fill | Nu | Da | Mesajele da | entitlement + consum canal |
| Campanii email | Limitat | Da | Eventual overage | după măsurare Resend |
| Publicare Meta/Google/TikTok | Nu | Da | Numai dacă există cost | nu taxați arbitrar API gratuit |
| AI imagini/Studio | Nu | Da | Da | viitor, cost pe operație |
| Storage profil/galerie | Da, cotă rezonabilă | Cotă mai mare | Nu inițial | prevenire abuz |

## 14. Riscuri și datorii prioritizate

### P0

1. Sursele de adevăr pentru plan/preț sunt multiple și pot diverge.
2. Ledgerul staging nu este conectat la consum; nu trebuie considerat sistem lansabil.
3. Lipsa reservation/settlement poate pierde credite sau oferi consum gratuit la timeout/retry.
4. Granturile Stripe necesită idempotency și reconciliere strictă.
5. Nu există măsurare reală a costului AI/tokenilor și segmentelor SMS.
6. Starea bazelor live și a produselor Stripe nu este verificată.

### P1

1. Entitlements sunt dispersate în cod, nu într-un catalog/versioning unic.
2. Booking limit este verificat în mai multe căi.
3. `usage_ledger` are cost estimat, dar nu o politică de actualizare a tarifelor/model versions.
4. Soldul ledgerului este recalculat din istoric; trebuie testat la volum.
5. Refundurile de credit și chargebackurile nu au politică.
6. Capabilities staging nu sunt mapate la planuri.
7. Funcțiile social publishing au stări mock/live/staging și nu trebuie promovate comercial înainte de production hardening.

### P2

1. Costurile email tranzacțional și SMTP sunt necunoscute.
2. Storage/egress nu este atribuit per tenant.
3. Limitele zilnice AI sunt greu de explicat alături de credite; trebuie înlocuite sau păstrate doar ca anti-abuz.
4. Prețul în lei și costurile în EUR/USD necesită buffer de curs și TVA.
5. Un „credit” fără definiție stabilă poate deveni opac; afișați costul înainte de acțiune.

## 15. Verificări manuale necesare

### Stripe

- Products și Prices active/archived, IDs, RON, interval, tax behavior;
- contract/fee real, refunds, disputes și discounts;
- subscriptions per status și distribuția pe plan;
- webhook endpoints, evenimente, retries și evenimente eșuate;
- Customer Portal configuration și proration behavior.

### Supabase

- migrările staging/production aplicate;
- RLS/grants/functions pentru ledgers;
- planul și costul organizației;
- DB size, storage, egress, MAU, compute și spend cap;
- volum per tabel și estimare de creștere.

### AI

- provider/model efectiv în fiecare environment;
- billing tier, token usage, rate limits și cost lunar;
- prompt/output mediu pe Marketing AI și asistenți;
- statusul deprecării modelelor și planul de migrare.

### Comunicații

- contract și tarif SMSO, segmente facturate și sold;
- provider/plan SMTP tranzacțional;
- plan Resend, contacts, email quota, overage și deliverability;
- cost WhatsApp/Meta/BSP înainte de lansare.

### Produs

- utilizare pe funcție și tenant;
- cost per booking, salon activ și abonat;
- motivul real de upgrade Pro/Pro+;
- toleranța la top-up, expirare și reportare credite;
- tratamentul fiscal/contabil al creditelor preplătite și expirate.

## 16. Ordine recomandată de implementare

### Faza 0 — decizii și măsurare

- definiți unitatea de credit și marja țintă;
- verificați dashboardurile și contractele;
- instrumentați tokenii AI, segmentele SMS și costul per operație;
- definiți noul catalog de planuri și politica de expirare/refund.

### Faza 1 — booking gratuit

- eliminați enforcementul limitei din toate căile;
- actualizați UI, pricing și mesaje;
- păstrați anti-abuz și observabilitate;
- nu modificați încă abonamentele Stripe existente.

### Faza 2 — wallet intern

- aduceți ledgerul staging pe ramura țintă după review;
- adăugați proveniență, operations/reservations și usage linkage;
- UI read-only pentru owner și admin;
- granturi promoționale controlate; fără vânzare încă.

### Faza 3 — consum real

- SMS ca primul consumabil, fiind simplu și măsurabil;
- Marketing AI după token instrumentation;
- apoi asistenți și viitoare imagini;
- reconcile/retry și alerte de inconsistență.

### Faza 4 — billing

- produse top-up și Checkout one-time;
- webhook idempotent, refunds și chargebacks;
- credite lunare pe invoice paid;
- trial/upgrade/downgrade.

### Faza 5 — migrare comercială

- cohortă internă/staging;
- saloane pilot;
- abonați legacy cu credit compensatoriu;
- migrare graduală și monitorizare marjă/churn.

## 17. Referințe de cod principale

### Planuri și billing — main

- `lib/legal/company.ts::LEGAL_PRICING`
- `lib/billing/plans.ts`
- `lib/billing/entitlements.ts`
- `lib/billing/checkBookingLimit.ts`
- `lib/limits/checkBarberLimit.ts`
- `lib/billing/stripePrices.ts`
- `lib/billing/stripeCheckout.ts`
- `lib/billing/changeSubscriptionPlan.ts`
- `lib/billing/syncStripeSubscription.ts`
- `app/api/billing/checkout/route.ts`
- `app/api/billing/webhook/route.ts`
- `app/admin/billing/page.tsx`
- `supabase/migrations/20260622_plans_pricing.sql`
- `supabase/migrations/20260723_pricing_sms_reminder_only.sql`

### Consum și furnizori — main

- `lib/marketing-ai/providers/config.ts`
- `lib/marketing-ai/limits.ts`
- `lib/marketing-ai/usage.ts`
- `app/api/marketing-ai/generate/route.ts`
- `lib/assistant/config.ts`; `lib/assistant/runChat.ts`
- `lib/platform-assistant/config.ts`; `lib/platform-assistant/runChat.ts`
- `lib/sms/sendSms.ts`; `lib/sms/usage.ts`
- `lib/email/email.ts`
- `lib/frizeo-email/provider.ts`
- `app/api/barber/avatar/route.ts`; `app/api/salon/logo/route.ts`; `app/api/salon/gallery/route.ts`

### Credite și integrări — staging

- `supabase/migrations/20261005071701_frizeo_v2_integration_foundation.sql`
- `supabase/migrations/20261005085530_frizeo_v2_integration_integrity.sql`
- `supabase/migrations/20261005115158_frizeo_v2_credit_balance_fail_closed.sql`
- `lib/integrations/credits.ts`
- `lib/integrations/usage.ts`
- `lib/integrations/capabilities.ts`
- `lib/integrations/providers/contract.ts`
- `lib/integrations/meta/`
- `lib/integrations/google-business/`
- `lib/integrations/tiktok/`
- `docs/FRIZEO_V2_INTEGRATION_FOUNDATION.md`

## 18. Concluzie

Direcția „booking și marketplace gratuite, monetizare prin premium + credite” este potrivită pentru Frizeo și pentru modelul său multi-tenant. Cea mai mare parte a schimbării nu este în motorul de booking, ci în centralizarea entitlements, măsurarea costurilor și construirea unui ciclu financiar sigur al creditelor.

Ledgerul de pe staging reduce semnificativ riscul tehnic și merită reutilizat, dar este doar nucleul contabil. Înainte de vânzarea creditelor trebuie completat cu operații rezervabile, proveniență Stripe, granturi lunare, refunds, usage real și UI. Eliminarea limitei de booking poate fi făcută înainte, cu condiția păstrării protecțiilor anti-abuz și a unei strategii clare pentru valoarea oferită abonaților actuali.

Nu se recomandă stabilirea valorii creditului sau a numărului inclus în plan înainte de colectarea consumului real pentru AI, segmente SMS, email și media. Prețurile publice ale furnizorilor sunt repere, nu costul contractual final al Frizeo.
