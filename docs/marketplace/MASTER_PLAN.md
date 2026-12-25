# Frizeo 3.0 — Master Plan

**Stare:** fundație strategică Phase 0
**Actualizat:** 14 decembrie 2026
**Sursă de adevăr:** acest document, împreună cu [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md), [DECISIONS_LOG.md](./DECISIONS_LOG.md) și [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)

## 1. Viziune și model comercial

Frizeo 3.0 evoluează dintr-o aplicație de programări într-o platformă pentru saloane și profesioniști. Motorul de booking, marketplace-ul, profilurile publice și recenziile formează nivelul gratuit. Monetizarea se mută către funcționalități premium și consum măsurabil, facturate salonului.

Principiile obligatorii sunt:

- booking gratuit și nelimitat, fără taxă per programare;
- salonul (`tenant_id`) este unitatea de abonament, entitlement, sold și facturare;
- identitatea profesională a frizerului este permanentă și portabilă;
- datele comerciale ale salonului rămân la salon când un frizer pleacă;
- accesul la o funcție și consumul ei sunt decizii separate;
- soldurile WhatsApp, SMS și Marketing AI sunt distincte și nu se compensează reciproc;
- abonații existenți își păstrează beneficiile contractate prin entitlements legacy explicite;
- orice schimbare este validată întâi pe staging, cu flags și rollback;
- costurile și marja se măsoară în Super Admin înainte de extinderea consumului.

## 2. Catalog comercial țintă

### 2.1 Decizii aprobate ca direcție

| Plan | Preț lunar | Frizeri incluși | Booking | Observații |
|---|---:|---:|---|---|
| Free | 0 lei | până la 5 | nelimitat | marketplace, profiluri și recenzii; acces demonstrativ la premium |
| Pro | 79 lei | 1 | nelimitat | premium și consum inclus conform catalogului final |
| Pro+ | 199 lei | 3 | nelimitat | premium și consum inclus conform catalogului final |
| Custom | ofertă | peste 5 | nelimitat | limite și suport negociate |

Pentru oferta nouă, SMS-ul nu este inclus în abonament și se cumpără separat. Stripe rămâne furnizorul pentru abonamente și achiziții suplimentare. Accesul demonstrativ Free trebuie să fie limitat, măsurabil și revocabil, fără să simuleze un abonament Stripe.

### 2.2 Propuneri care necesită validare comercială

| Element | Propunere | Decizie necesară înainte de implementare comercială |
|---|---|---|
| Business | 329 lei/lună, 5 frizeri | preț, poziționare față de Free și beneficii diferențiatoare |
| WhatsApp tranzacțional | 300 / 900 / 1.500 mesaje | maparea exactă Pro / Pro+ / Business, fair-use, reportare și overage |
| Demo premium Free | acces demonstrativ | funcții, durată, cote, resetare și eligibilitate |
| Custom | peste 5 frizeri | prag, preț minim, cote și SLA |

Free are mai multe locuri decât Pro și Pro+. Aceasta este o alegere comercială neobișnuită, dar explicită; experiența și comunicarea trebuie să explice faptul că planurile plătite cumpără capabilități și consum, nu doar locuri. Nicio automatizare de downgrade nu va dezactiva frizeri fără o regulă aprobată și o notificare prealabilă.

## 3. Matricea produsului

| Domeniu | Gratuit | Premium prin abonament | Consumabil | Viitor / separat |
|---|---|---|---|---|
| Booking | nelimitat | configurări/automatizări avansate | — | avans/plată online |
| Marketplace și pagini publice | listare, profil salon/frizer, vizibilitate fără booking | promovare și analytics, după validare | — | ranking comercial, după politică |
| Recenzii | salon și frizer; autor verificat | instrumente operaționale, nu cumpărarea reputației | invitații pe canal cu cost | — |
| WhatsApp tranzacțional | demo controlat, dacă se aprobă | cote lunare propuse | sold/top-up WhatsApp | furnizor și tarif de validat |
| SMS | — pentru oferta nouă | beneficiile legacy rămân protejate | sold/top-up SMS | — |
| Marketing AI | demo controlat | acces la modul | sold Marketing AI | modele și tarifare revizuibile |
| Asistent AI | demo/control pe entitlement | acces premium | consum după modelul de cost aprobat | extinderi agentice |
| Frizeo Email | bază de produs de validat | campanii, segmente, automatizări | costul email poate primi cotă separată ulterior | — |
| Statistici | indicatori de bază | rapoarte avansate | — | benchmarking agregat, cu privacy review |
| Integrări Meta/TikTok/Google Business | — | proiect separat | propriile limite/credite doar după aprobare | protejate de reconcilierea Frizeo 3.0 |

Catalogul final de beneficii nu va fi duplicat în UI, API și webhookuri. El va fi rezolvat de un motor centralizat, versionat.

## 4. Arhitectura țintă

```mermaid
flowchart LR
  Tenant[Salon / tenant] --> Catalog[Plan catalog versionat]
  Catalog --> Entitlements[Entitlement resolver]
  Legacy[Contract legacy] --> Entitlements
  Demo[Demo Free] --> Entitlements
  Entitlements --> Booking[Booking]
  Entitlements --> Premium[AI / Email / Statistici / Automatizări]
  Entitlements --> Channels[WhatsApp / SMS]
  Channels --> W[Sold WhatsApp]
  Channels --> S[Sold SMS]
  Premium --> A[Sold Marketing AI]
  StripeBilling[Stripe Billing + add-ons] --> Catalog
  StripeBilling --> W
  StripeBilling --> S
  StripeBilling --> A
  Usage[Usage + cost ledger] --> SuperAdmin[Cost și rentabilitate]
```

### 4.1 Motorul de entitlements

Ordinea de rezolvare propusă:

1. protecții de platformă și kill switch;
2. contract legacy explicit;
3. override administrativ auditat și cu expirare;
4. abonament Stripe activ și versiunea de catalog asociată;
5. plan Free;
6. demo eligibil, limitat separat;
7. cotă/sold consumabil pentru operația concretă.

Motorul răspunde la „poate folosi funcția?”, iar ledgerul răspunde la „are suficient consum și poate fi debitat idempotent?”. Verificarea se face server-side; UI doar reflectă rezultatul.

### 4.2 Solduri și ledgers

Se păstrează trei domenii comerciale distincte:

- `whatsapp_transactional` — mesaje tranzacționale;
- `sms` — segmente sau mesaje conform unității furnizorului;
- `marketing_ai` — unitatea comercială stabilită pentru generare/execuție AI.

Fiecare domeniu are granturi lunare, granturi cumpărate și promoționale, expirare explicită, debit idempotent, reversare, audit și reconciliere. Ledgerul generic existent doar pe staging poate fi reutilizat ca model după extragere și revizie; nu se importă întreaga ramură staging.

### 4.3 Separarea fluxurilor financiare

```mermaid
flowchart TD
  Salon -->|abonament| Billing[Stripe Billing Frizeo]
  Salon -->|top-up| Consumabile[Solduri Frizeo]
  Client -->|avans/plată serviciu| Connect[Stripe Connect salon]
  Billing -.separat.-> Connect
  Consumabile -.separat.-> Connect
```

Plățile clientului către salon nu acordă entitlements și nu alimentează soldurile Frizeo. Modulul Stripe Connect rămâne ulterior, independent, cu flag implicit off și exclusiv Test Mode până la aprobările sale.

## 5. Identitate profesională, marketplace și reputație

Frizerul va avea o identitate internă permanentă, separată de apartenența la un salon. Apartenența este o relație temporală, cu rol, status și interval de valabilitate.

La transfer:

- se păstrează contul, profilul profesional, portofoliul propriu și reputația personală eligibilă;
- nu se transferă clienții salonului, programările istorice comerciale, prețurile, încasările, notițele interne, analytics sau campaniile;
- accesul la vechiul tenant se revocă, dar auditul istoric rămâne;
- programările viitoare necesită un flux de reasignare/anulare explicit, nu mutare implicită.

Recenziile salonului și ale frizerului sunt obiecte distincte. O recenzie publică poate proveni din booking Frizeo sau dintr-o vizită externă, însă autorul trebuie verificat, iar tipul verificării trebuie afișat. Sunt obligatorii: deduplicare, actualizarea aceleiași recenzii în locul spamului, raportare, moderare auditată, drept la răspuns și rate limiting. Moderarea nu poate transforma plata într-un avantaj de rating.

Marketplace-ul `/frizerii` va extinde rutele publice existente cu profiluri salon/frizer, portofoliu, căutare, filtre, metadata, structured data, sitemap și coduri QR. Vizibilitatea publică este independentă de activarea bookingului online.

## 6. Fazele Frizeo 3.0

### Phase 0 — fundație și decizii

- audituri current state și pricing/credits;
- reconciliere sigură main/staging;
- catalog aprobat vs propuneri;
- strategie flags, backup, rollback și migrare;
- plan concret pentru Phase 1.

### Phase 1 — Free Booking & Entitlements

- motor centralizat și catalog versionat;
- booking gratuit și nelimitat pe toate căile;
- limite de frizeri conform catalogului aprobat;
- cohortă legacy și demo Free;
- instrumentare minimă de cost/usage;
- rollout staging cu flags și verificări țintite.

Soldurile comerciale pot fi modelate în Phase 1, dar cumpărarea și consumul lor se activează numai în faza dedicată.

### Phase 2 — Solduri și monetizare consumabilă

- ledgers separate WhatsApp/SMS/Marketing AI;
- granturi lunare, cumpărate și promoționale;
- Stripe add-ons, webhook inbox și reconciliere;
- dashboard owner și Super Admin;
- cote WhatsApp numai după validarea furnizorului și costurilor.

### Phase 3 — Identitate, reputație și marketplace

- identitate profesională permanentă și memberships;
- transfer controlat;
- recenzii salon/frizer și vizite externe verificate;
- profiluri, portofoliu, QR și dezvoltarea `/frizerii`;
- vizibilitate separată de booking.

### Phase 4 — Premium suite

- Marketing AI, Asistent AI și Frizeo Email;
- statistici și automatizări;
- cost attribution și rentabilitate în Super Admin;
- politici de fair-use și consum.

### Proiect protejat — Meta, TikTok și Google Business

Integrările aflate pe staging rămân proiect separat. Ele nu se aduc prin merge general, nu se rescriu în Phase 1 și nu se declară production-ready pe baza existenței codului. Orice integrare se promovează selectiv după verificarea DPA, token storage, scopes, retenției, webhookurilor și stării migrărilor.

### Phase 5 — Payments & Deposits

- Stripe Connect per salon;
- avans fix/procentual sau plată integrală per serviciu;
- integrare cu holdul temporar și confirmare din webhook;
- eșec, expirare, late success, anulare, refund, reprogramare și no-show;
- rapoarte financiare separate;
- feature flag implicit off, staging și Stripe Test Mode;
- review juridic/fiscal și de securitate înainte de production.

Documentație: [PAYMENTS_AND_DEPOSITS.md](./PAYMENTS_AND_DEPOSITS.md), [STRIPE_CONNECT.md](./STRIPE_CONNECT.md), [CANCELLATION_AND_REFUND_POLICY.md](./CANCELLATION_AND_REFUND_POLICY.md).

## 7. Gates globale

Nicio fază nu trece în production fără:

- deciziile comerciale necesare marcate `Aprobată` în Decisions Log;
- inventar al datelor și migrare additive/expand–migrate–contract;
- RLS, verificări server-side, idempotency și negative tests;
- backup verificabil și exercițiu de restaurare proporțional riscului;
- flags/kill switch și rollback documentat;
- reconciliere Stripe/furnizor pentru operațiile financiare;
- monitorizare, praguri de cost și responsabil operațional;
- pilot staging și aprobare explicită de lansare.

## 8. Documente de bază

- [FRIZEO_CURRENT_STATE_AUDIT.md](./FRIZEO_CURRENT_STATE_AUDIT.md)
- [FRIZEO_PRICING_AND_CREDITS_AUDIT.md](./FRIZEO_PRICING_AND_CREDITS_AUDIT.md)
- [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md)
- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)
- [DECISIONS_LOG.md](./DECISIONS_LOG.md)

## Phase 6A — WhatsApp Business, 25 decembrie 2026

Decizie aprobată pentru staging. Fiecare salon folosește un număr propriu prin Embedded Signup. Fără expeditor central. Pilot exclusiv Demo Barber Salon. Arhitectura și limitele implementării sunt documentate în [WhatsApp](WHATSAPP_ARCHITECTURE.md). Activarea depinde de verificarea fluxului real.
