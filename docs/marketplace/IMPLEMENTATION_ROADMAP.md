# Frizeo 3.0 — Implementation Roadmap

**Actualizat:** 19 decembrie 2026
**Stare:** vezi secțiunea Phase 1 din [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)

## 1. Reguli de livrare

- `main` este baza funcțională curentă; `staging` este o sursă de componente candidate, nu o ramură de importat integral.
- Fiecare fază pornește dintr-un branch dedicat și ajunge întâi în staging printr-o schimbare revizuită.
- Migrările sunt additive și noi; migrările istorice nu se rescriu.
- Accesul este verificat server-side prin entitlements; UI nu este control de securitate.
- Schimbările cu bani sau consum sunt idempotente, auditate și reconciliabile.
- Feature flags sunt implicit off în production și au un owner, o dată de eliminare și un kill switch.
- Meta, TikTok și Google Business rămân proiect separat și nu sunt atinse de Phase 1.

## 2. Strategia sigură de reconciliere main ↔ staging

La 14 decembrie 2026:

- `origin/main`: `89b134488dd420d6c805d80ba40ea48da88a9748`;
- `origin/staging`: `1d84b7cb4978bfb6b533e4f381f4e4b4b197a1eb`;
- merge-base: `dd517f98f8cf9372a2c660ebdbf9db5f224e20f3`;
- diferența este mare (199 fișiere, aproximativ +27.129/−236), deci merge-ul general este nesigur.

Reconcilierea recomandată:

1. menținerea branch-urilor de integrare protejate și fără rebase distructiv;
2. inventarierea schimbării candidate la nivel de fișier, migrare, API și test;
3. extragerea conceptului, nu cherry-pick automat, când schimbarea staging este amestecată cu proiectul de integrări;
4. port selectiv într-un branch Phase 1 pornit din `main` actualizat;
5. migrare nouă, izolată, cu RLS și rollback logic, dacă schema este necesară;
6. teste țintite și comparație de comportament;
7. PR separat către staging; nicio promovare în production în Phase 1 fără gate explicit.

Componente candidate pentru reutilizare:

| Componentă | Stare demonstrată | Strategie |
|---|---|---|
| motor booking și hold pending de 10 minute | implementat pe main | se păstrează; se elimină doar gate-ul comercial de număr programări |
| Stripe Billing și webhook abonamente | implementat pe main | se extinde ulterior cu catalog versionat; nu se modifică produse Live în Phase 1 |
| credit ledger tenant-scoped | cod și migrări doar pe staging | model bun pentru append-only/idempotency/expiry; se extrage și se revizuiește, nu se importă integral |
| usage ledger/capabilities | fundație pe staging | necesită wiring real către furnizori și cost attribution |
| WhatsApp | registry/foundation și webhook placeholder | nu este sistem tranzacțional funcțional; furnizorul, trimiterea, statusurile și cotele trebuie construite |
| recenzii salon | implementate pe main | bază pentru faza de reputație; recenziile frizerului și vizitele externe sunt ulterioare |
| Meta/TikTok/Google Business | dezvoltare pe staging | proiect protejat; exclus din Phase 1 și reconciliere generală |

## 3. Phase 1 — Free Booking & Entitlements

Implementarea pornește din staging pentru ca integrarea să conțină exclusiv diff-ul Phase 1. Configurația activă și rollback-ul sunt descrise în [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

### Obiectiv

Bookingul devine gratuit și nelimitat fără regresii de concurență, iar toate beneficiile comerciale sunt decise de un motor centralizat care protejează abonații existenți.

### În afara scope-ului

- cumpărarea efectivă de credite;
- activarea WhatsApp sau schimbarea furnizorului SMS;
- produse/prețuri Stripe Live;
- marketplace/identitate/reviews extinse;
- integrările Meta/TikTok/Google Business;
- Stripe Connect și plățile clienților.

### P1.0 — Freeze, inventar și siguranță

Livrabile:

- snapshot read-only al planurilor tenant, subscription status, Stripe customer/subscription/product/price IDs și beneficiilor active;
- inventar exact al tuturor locurilor în care `plan`, limita de booking și limita de frizeri decid comportamentul;
- matrice legacy: beneficiu contractat → cohortă → sursă → regulă de expirare;
- confirmarea istoricului migrărilor aplicate pe staging și production;
- backup înainte de prima migrare și procedură de restaurare verificată;
- set minim de metrici baseline: booking create/hold errors, active barbers, notificări, conversii, costuri furnizori.

Gate: fără inventar și snapshot nu se schimbă schema sau comportamentul.

### P1.1 — Catalog versionat și resolver

Se introduce o singură reprezentare pentru:

- `free`, `pro`, `pro_plus`, `business`, `custom`;
- versiunea ofertei (`legacy_*`, `frizeo_3_v1`);
- limite de frizeri;
- capabilități premium;
- cote incluse, fără a le confunda cu soldul consumabil;
- sursa entitlementului și perioada de valabilitate.

Contractul server-side recomandat întoarce cel puțin:

```ts
type EntitlementDecision = {
  allowed: boolean;
  capability: string;
  source: "free" | "subscription" | "legacy" | "demo" | "admin_override";
  catalogVersion: string;
  limit?: number | null;
  expiresAt?: string | null;
  reason: string;
};
```

Persistența trebuie să fie tenant-scoped, cu RLS, chei unice pentru cohortă/versiune și audit pentru override. Service role nu înlocuiește verificarea explicită a `tenant_id`.

Gate: teste unitare pe precedență, expirare și izolare între tenanți.

### P1.2 — Booking gratuit și nelimitat

Se elimină verificarea comercială a numărului de programări din:

- `lib/billing/checkBookingLimit.ts` și consumatorii săi;
- `lib/bookings/reservePendingHold.ts`;
- `app/api/bookings/create/route.ts`;
- căile Asistentului AI care creează programări;
- UI, mesaje de upgrade și indicatori care prezintă limita actuală de 80.

Se păstrează fără relaxare:

- verificarea tenantului și frizerului;
- programul, serviciul și disponibilitatea;
- protecția la suprapuneri și holduri expirate;
- rate limiting și protecția anti-abuz;
- statusurile și auditul bookingului.

Gate: aceleași rezultate pe toate căile de creare, inclusiv concurență și expirarea holdului; nicio referință activă la limita de booking.

### P1.3 — Limite de frizeri și downgrade sigur

Catalogul țintă este Free 5, Pro 1, Pro+ 3, Business propus 5, Custom >5. Business nu se activează până când prețul și beneficiile sunt aprobate.

Reguli de siguranță:

- un downgrade nu șterge frizeri și nu transferă date;
- dacă un tenant depășește noua limită, se blochează doar adăugarea următoare și se deschide un caz de remediere;
- dezactivarea automată existentă la schimbarea planului se elimină sau se pune sub flag înainte de noul catalog;
- ownerul vede limita, consumul și motivul deciziei;
- invitațiile și toate API-urile folosesc același resolver.

Gate: scenarii upgrade/downgrade/cancel/reactivate și tenant cu mai mulți frizeri decât limita.

### P1.4 — Protecția abonaților existenți

Fiecare abonat plătitor existent primește o cohortă legacy deterministă, nu o excepție informală. Snapshotul include beneficiile contractate, inclusiv SMS dacă era inclus, indiferent de noua ofertă.

Reguli:

- webhookurile Stripe nu suprascriu accidental cohorta legacy;
- migrarea la oferta nouă cere acceptare explicită sau o bază contractuală aprobată;
- anularea/reactivarea și schimbarea planului au reguli documentate;
- override-urile Super Admin sunt temporare și auditate;
- niciun beneficiu legacy nu este dedus doar din textul paginii de pricing.

Gate: listă reconciliată tenant ↔ Stripe ↔ entitlement înainte și după dry run.

### P1.5 — Demo premium pentru Free

Demo este un entitlement separat cu eligibilitate, început, expirare, cotă și istoric. Nu creează subscription și nu acordă automat sold cumpărat.

Implementarea pornește numai după decizia privind funcțiile, durata și cotele demo. Abuzul se limitează la nivel de tenant și identitate verificată, fără fingerprinting excesiv.

### P1.6 — Observabilitate și Super Admin

Minimul Phase 1:

- eveniment pentru decizia de entitlement, fără date sensibile inutile;
- usage per tenant/capability/provider;
- cost estimat numai când există tarif verificat și versiunea tarifului;
- venit atribuit planului și cohortă legacy;
- alerte pentru creșteri anormale, sold negativ/imposibil și webhook lag;
- vizualizare read-only în Super Admin înainte de controale mutabile.

### P1.7 — Rollout

Ordinea recomandată:

1. flags off + cod deployat pe staging;
2. shadow evaluation: resolverul nou comparat cu decizia curentă, fără efect;
3. cohortă internă allowlist;
4. booking nelimitat pe staging;
5. catalog/seat limits pe staging după validarea datelor;
6. pilot controlat și observare;
7. production readiness review separat;
8. rollout gradual numai prin decizie explicită.

## 4. Feature flags

| Flag | Implicit | Rol | Rollback |
|---|---|---|---|
| `FRIZEO_3_ENTITLEMENTS_V1` | off | activează resolverul nou | revine la resolverul curent |
| `FRIZEO_3_ENTITLEMENTS_SHADOW` | off | compară fără efect | oprește evaluarea/telemetria |
| `FRIZEO_3_FREE_BOOKING` | off | ignoră limita comercială de booking | reactivează gate-ul curent temporar |
| `FRIZEO_3_NEW_CATALOG` | off | aplică planurile/seat limits noi | păstrează catalogul legacy |
| `FRIZEO_3_FREE_PREMIUM_DEMO` | off | activează demo Free | oprește noi demo-uri; păstrează auditul |
| `FRIZEO_3_LEGACY_ENTITLEMENTS` | on doar după backfill validat | prioritizează cohortele legacy | oprire doar prin incident procedure |

Flags de mediu sunt kill switches, nu configurație comercială per tenant. Pentru pilot se folosește allowlist persistentă și auditată.

## 5. Backup, migrare și rollback

### Backup

- export/snapshot pentru tenants, subscriptions, plan overrides, barbers și setările canalelor;
- inventar al migrărilor și politicilor RLS aplicate, nu doar al fișierelor din Git;
- export read-only Stripe al clienților, abonamentelor, produselor și prețurilor relevante;
- confirmarea Point-in-Time Recovery/backup din dashboard și testarea procedurii de restore într-un mediu izolat;
- niciun secret sau payload personal în documentație/loguri.

### Migrare

- expand: tabele/câmpuri noi nullable, indexuri și politici;
- migrate: backfill idempotent, paginat, reluabil și raport de diferențe;
- switch: shadow, allowlist, apoi flag;
- contract: eliminarea vechilor coloane/gates într-o fază ulterioară, după perioada de stabilitate.

Migrările includ indexuri pentru coloanele folosite de RLS și teste negative cross-tenant. Funcțiile `security definer`, dacă sunt inevitabile, au `search_path` fix și acces minim.

### Rollback

- mai întâi se oprește flagul, fără ștergere de date;
- backfillurile sunt reversibile logic prin status/versiune, nu prin `DELETE` în masă;
- evenimentele și ledgers rămân append-only;
- schimbările Stripe Live nu fac parte din Phase 1;
- dacă o limită nouă produce regresii, se revine la catalogul legacy, nu se dezactivează utilizatori;
- fiecare release are owner, criterii de rollback și fereastră de observare.

## 6. Criterii de ieșire Phase 1

- toate căile de booking sunt nelimitate comercial și păstrează protecțiile operaționale;
- catalogul și entitlements au o singură sursă server-side;
- cohortele legacy sunt reconciliate cu Stripe și confirmate;
- seat limits sunt consistente și downgrade-ul nu pierde date/acces arbitrar;
- demo Free este ori implementat după decizie, ori rămâne flag off fără a bloca bookingul;
- RLS și testele cross-tenant sunt trecute;
- metricile baseline/after nu arată regresii;
- backup/restore și rollback prin flag sunt verificate;
- nu există schimbări în proiectul protejat de integrări sau Stripe Live.

## 7. Roadmap ulterior

### Phase 2 — Solduri și consumabile

Ledgers WhatsApp/SMS/Marketing AI, granturi lunare/cumpărate/promoționale, Stripe add-ons, webhook inbox, reconciliere și dashboarduri.

### Phase 3 — Identitate și marketplace

Identitate profesională permanentă, apartenență la salon și transfer, recenzii de salon și de frizer, verificarea adresei autorului pentru recenzii fără booking Frizeo, portofoliu, coduri QR distincte și `/frizerii` extins.

Pe pagina salonului, recenziile de salon preced lista echipei. Numele și fotografia deschid profilul, numărul evaluărilor duce la recenziile individuale, iar „Alege” duce la programare. Listarea și afișarea profilului sunt independente de activarea bookingului online.

### Phase 4 — Premium suite

Marketing AI, Asistent AI, Frizeo Email, statistici și automatizări, toate cu entitlements și cost attribution.

Accesul se decide per salon. În catalogul nou, generarea Marketing AI cu furnizor folosește soldul existent, iar asistentul înregistrează consumul fără a debita un sold neaprobat. Emailul salonului folosește contacte cu consimțământ propriu, campanii și recurență săptămânală. Staging permite procesarea manuală cu livrare simulată și sandbox opțional. Super Admin urmărește costurile estimate și operațiunile fără tarif configurat, separat pe monedă.

### Proiect separat — Integrări

Meta, TikTok și Google Business urmează propriul design, DPA, token lifecycle, retention, testare și rollout. Reutilizează entitlements numai prin contract stabil.

### Phase 5 — Payments & Deposits

Stripe Connect, avansuri și plăți online rămân modul independent. Subfazele sunt discovery juridic/fiscal, design, fundație Connect în Test Mode, checkout/hold, excepții/refunduri, reconciliere/rapoarte, testare și production readiness review. Finalizarea reviewului nu activează automat production.

Dependențe:

```mermaid
flowchart LR
  E[Phase 1 Entitlements] --> C[Phase 2 Consumabile]
  E --> M[Phase 3 Marketplace]
  C --> P[Phase 4 Premium]
  M --> X[Phase 5 Connect]
  E --> X
  H[Booking hold] --> X
  J[Juridic/fiscal] --> X
```

## Phase 6 · Commercial Model, AI Optimization & Launch Readiness

Continuarea PR #154 este condiționată de testarea checkoutului Stripe Test pentru echipe, o plată refuzată, modificări de locuri, replay și reconciliere. Verifică separat Connect și booking gratuit. Validează tarifele furnizorilor, benchmarkul AI în română, protecțiile promoțiilor, fluxul email cu aprobare și consimțământ, precum și dashboardul cu date de staging. Nu publica oferta înainte de verificarea juridică și fiscală. Nu activa producția în cadrul acestei lucrări.

## Phase 6 · WhatsApp Business în paralel, fără blocarea Billing

1. Motor independent de transport, fără expediere. Contractele și testele sunt în lib/notifications/transactional. Păstrăm workerul de programări și mecanismele actuale SMS/email. Nu reutilizăm canalul de publicare marketing.
2. Persistență izolată și autorizare. Înainte de deschiderea conectării implementează schema și testele RLS descrise în WHATSAPP_BUSINESS.md. Validează Embedded Signup în Frizeo Messaging App cu un tenant de test, inclusiv revocarea accesului și Coexistence pentru conturi eligibile.
3. App Review, template-uri Utility, verificarea semnăturii și reconcilierea cu date de test. Testează livrare, retragere, timeout, replay, callback întârziat, separare între două saloane și fallback fără dubluri.
4. Evaluează Gupshup și Meta Multi-Partner Solution. Cere confirmarea scrisă a costurilor și responsabilităților. Reia creditele, Stripe și ofertele numai cu decizie comercială separată. Nu condiționa validarea Free/Pro, AI, Connect sau email de aprobarea Meta.

## Phase 6A — WhatsApp Business, 25 decembrie 2026

Decizie aprobată pentru staging. Fiecare salon folosește un număr propriu prin Embedded Signup. Fără expeditor central. Pilot exclusiv Demo Barber Salon. Arhitectura și limitele implementării sunt documentate în [WhatsApp](WHATSAPP_ARCHITECTURE.md). Activarea depinde de verificarea fluxului real.
