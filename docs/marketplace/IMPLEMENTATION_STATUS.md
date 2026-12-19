# Frizeo 3.0 — Implementation Status

**Data verificării:** 19 decembrie 2026
**Branch Phase 1:** `feature/frizeo-3-entitlements`
**Bază main verificată:** `89b134488dd420d6c805d80ba40ea48da88a9748`
**Staging verificat:** `1d84b7cb4978bfb6b533e4f381f4e4b4b197a1eb`
**Tipul verificării:** cod, migrări și configurație versionată; fără modificări de runtime, DB, Stripe sau infrastructură

## 1. Rezumat executiv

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
