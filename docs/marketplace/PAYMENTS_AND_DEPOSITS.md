# Frizeo 3.0 — Payments & Deposits

**Stare:** pilot implementat exclusiv pentru staging și Stripe Test Mode. Secțiunile conceptuale rămân referință pentru producție.
**Mediu permis în faza inițială:** exclusiv staging + Stripe Test Mode
**Feature flag:** dezactivat implicit
**Dependențe:** motor centralizat de entitlements, Stripe Connect, politica juridică/fiscală validată

## 1. Scop

Modulul permite unui salon să solicite clientului un avans fix, un procent din valoarea serviciului sau plata integrală înainte de confirmarea programării. Banii pentru serviciu trebuie încasați de salon prin contul său Stripe conectat, nu amestecați cu abonamentele ori creditele Frizeo.

Pilotul păstrează holdul de 10 minute, folosește Checkout găzduit și primește doar carduri de test. Plata după expirarea holdului se rambursează, fără reluarea rezervării. Reprogramarea în pilot păstrează identificatorul programării și serviciul plătit. Validarea juridică și fiscală este necesară înainte de activarea în producție.

## 2. Principii

1. Walletul de credite Frizeo, abonamentul Frizeo și plata clientului către salon sunt trei domenii complet separate.
2. Salonul este beneficiarul plății pentru serviciu; modelul Connect și contractele trebuie să reflecte această responsabilitate.
3. Programarea cu plată obligatorie se confirmă numai după un eveniment Stripe verificat server-side.
4. Redirectul clientului nu este dovada plății.
5. Orice operație este idempotentă și auditabilă.
6. Sumele sunt calculate server-side din snapshotul serviciului și politica activă, niciodată acceptate de la browser.
7. O plată nu trebuie atașată altui tenant, barber, serviciu sau booking.
8. Feature flagul este fail-closed; lipsa entitlements sau a contului Connect dezactivează plata.
9. În prima versiune se acceptă un singur salon beneficiar și o singură monedă per plată.
10. Nu se stochează date de card în Frizeo.

## 3. Separarea domeniilor financiare

| Domeniu | Plătitor | Beneficiar | Stripe objects | Persistență Frizeo |
|---|---|---|---|---|
| Abonament Frizeo | salon | Frizeo | Customer, Subscription, Invoice | `subscriptions`, billing audit |
| Credite consumabile | salon | Frizeo | one-time Checkout/PaymentIntent | `credit_ledger`, `usage_ledger` |
| Avans/plată booking | client | salon conectat | Connect PaymentIntent/Charge/Refund | modul nou payments/deposits |

Nu se reutilizează `subscriptions`, `credit_ledger` sau webhookul de billing ca ledger al plăților clienților. Pot exista endpointuri comune de infrastructură, dar handler-ele, secretele, tipurile și auditul trebuie separate logic.

## 4. Configurarea per serviciu

Politica efectivă a unui serviciu trebuie versionată și fotografiată la inițierea plății.

Tipuri:

- `none`: fără plată online;
- `fixed`: sumă fixă în unitatea monetară minoră;
- `percentage`: procent din prețul serviciului;
- `full`: valoarea integrală.

Câmpuri conceptuale:

- `payment_requirement`;
- `deposit_fixed_minor`;
- `deposit_percentage_basis_points`;
- `currency`;
- `payment_policy_version`;
- `refund_policy_version`;
- `enabled`.

Reguli:

- suma minimă este mai mare decât zero și nu depășește totalul serviciului;
- pentru procent, rotunjirea este deterministă în unitatea minoră;
- prețul, numele serviciului, durata, taxa și politica sunt snapshotuite pe booking/payment attempt;
- modificarea ulterioară a serviciului nu schimbă suma deja inițiată;
- serviciile cu preț variabil nu permit avans procentual/plată integrală fără o valoare finală determinabilă.

## 5. Integrarea cu holdul existent

Frizeo creează în prezent un booking `pending` cu `expires_at` la 10 minute. Triggerul de overlap ignoră holdurile expirate. Modulul va reutiliza această rezervare, dar durata trebuie configurată și aliniată cu metoda de plată acceptată.

### Flux sincron recomandat pentru card

```mermaid
sequenceDiagram
  participant C as Client
  participant F as Frizeo
  participant DB as Supabase
  participant S as Stripe Connect

  C->>F: Alege slot și serviciu
  F->>DB: Creează hold pending + expires_at
  F->>S: Creează PaymentIntent pe contul salonului
  S-->>C: Payment Element/Checkout
  S-->>F: webhook payment_intent.succeeded
  F->>DB: Confirmă atomic bookingul și plata
  F-->>C: Confirmare
```

### Invariante

- un hold poate avea mai multe încercări, dar maximum o plată finală acceptată;
- un PaymentIntent aparține unui singur booking și tenant;
- confirmarea bookingului și marcarea plății reușite trebuie făcute într-o tranzacție/apel atomic idempotent;
- cheia de idempotency Stripe derivă din booking + payment attempt, nu din input client;
- la retry se recuperează tentativa existentă, nu se creează automat o taxare nouă.

## 6. Mașina de stări

### Booking

- `pending_payment` — slot rezervat, plata nu este confirmată;
- `confirmed` — plata necesară a fost verificată sau serviciul nu cere plată;
- `payment_expired` — fereastra a expirat fără plată confirmată;
- `cancelled`;
- `completed`;
- `no_show`.

Pentru compatibilitate, prima implementare poate păstra `bookings.status = pending/confirmed/cancelled` și adăuga o stare separată de plată. Nu se recomandă suprasolicitarea unei singure coloane cu toate stările financiare.

### Payment attempt

- `created`;
- `requires_payment_method`;
- `requires_action`;
- `processing`;
- `succeeded`;
- `failed`;
- `expired`;
- `cancelled`;
- `refund_pending`;
- `partially_refunded`;
- `refunded`;
- `disputed`.

Starea locală este o proiecție auditabilă a obiectelor Stripe, nu o alternativă la acestea.

## 7. Plăți eșuate, expirate sau întârziate

### Eșec sigur

La `payment_intent.payment_failed`, tentativa se marchează eșuată. Holdul rămâne disponibil până la expirare pentru retry, fără a crea alt booking.

### Hold expirat

Un worker/reconciler marchează holdul expirat și anulează PaymentIntentul dacă acesta poate fi anulat. Slotul este eliberat. Operația este idempotentă.

### Confirmare întârziată

Dacă Stripe confirmă plata după expirarea holdului:

1. nu se confirmă automat peste un slot ocupat;
2. se verifică dacă același slot mai este liber;
3. dacă este liber, bookingul poate fi confirmat atomic;
4. dacă nu este liber, plata intră în `late_success_conflict` și se inițiază rambursarea automată sau review operațional, conform politicii;
5. clientul și salonul sunt notificați clar.

Pentru MVP se recomandă numai metode cu confirmare suficient de rapidă pentru fereastra holdului. Metodele asincrone se activează separat după definirea ferestrelor și a reconcilierii.

## 8. Model conceptual de date

Numele finale se decid la designul migrării.

### `tenant_payment_accounts`

- `tenant_id` unic;
- `stripe_connected_account_id`;
- `account_version`/namespace;
- `onboarding_status`;
- `charges_enabled`, `payouts_enabled`, `details_submitted`;
- `requirements_due_at`, `disabled_reason`;
- `livemode` obligatoriu și verificat;
- timestamps.

### `service_payment_policies`

- tenant, service, tip, sumă/procent, monedă;
- versiune, activ, effective timestamps;
- politica de anulare/refund asociată.

### `booking_payment_attempts`

- tenant, booking, connected account;
- Stripe PaymentIntent/Charge/Checkout IDs;
- amount requested/received/refunded, currency;
- status local și Stripe status;
- policy/service snapshots;
- idempotency key;
- failure code sanitizat;
- livemode;
- timestamps.

### `booking_refunds`

- tenant, booking, payment attempt;
- Stripe refund ID;
- amount, reason, initiator, policy result;
- status, failure reason sanitizat;
- idempotency key și timestamps.

### `payment_webhook_events`

- Stripe event ID unic;
- connected account ID;
- type, livemode, API version;
- processing status/attempts;
- received/processed timestamps;
- eroare sanitizată;
- fără payloaduri sensibile păstrate nelimitat.

### `payment_audit_log`

Evenimente append-only: configurare politică, inițiere, confirmare, expirare, anulare, refund, retry, conflict, override administrativ și dispute.

## 9. RLS și securitate

- toate tabelele expuse în `public` au RLS;
- mutațiile financiare se fac numai server-side/service role;
- owner/manager citesc numai datele tenantului; barberul vede numai bookingurile proprii dacă businessul aprobă;
- clientul vede o proiecție minimă numai prin token securizat/secret de plată corespunzător;
- `stripe_connected_account_id`, bookingul și tenantul sunt validate împreună la fiecare webhook;
- secretele Connect/webhook nu apar în `NEXT_PUBLIC_*`;
- nu se autorizează prin `user_metadata`;
- view-urile de raportare folosesc `security_invoker` sau sunt neexpuse;
- orice `SECURITY DEFINER` necesar stă în schemă privată, cu `search_path` fix și EXECUTE revocat din PUBLIC;
- evenimentele Stripe sunt deduplicate, semnătura verificată pe raw body și procesarea este idempotentă.

## 10. Entitlements și feature flags

Capabilități propuse:

- `payments.connect.onboarding`;
- `payments.deposits.configure`;
- `payments.deposits.collect`;
- `payments.refunds.manage`;
- `payments.reports.view`.

Flag global: `FRIZEO_PAYMENTS_ENABLED=false`.
Flag staging live-test: `FRIZEO_PAYMENTS_TEST_MODE_ENABLED=false`.

Condițiile cumulative pentru colectare:

1. mediul este staging;
2. cheia Stripe este test;
3. flagul global este activ;
4. tenant capability este activă;
5. contul conectat este eligibil și are `charges_enabled`;
6. politica serviciului este validă;
7. nu există mix între obiecte test/live.

## 11. Rapoarte financiare

Ownerul salonului trebuie să poată vedea:

- plăți reușite/eșuate/în procesare;
- avans, total serviciu și rest de plată offline;
- refunduri totale/parțiale;
- anulări, no-show și sume reținute;
- fee-uri Stripe și application fee numai dacă sunt disponibile și juridic corecte;
- reconciliere booking ↔ PaymentIntent ↔ Charge ↔ Refund;
- export cu monedă și timezone explicite.

Raportul Frizeo nu înlocuiește Stripe Dashboard, extrasul bancar, factura sau contabilitatea salonului.

## 12. Observabilitate și reconciliere

- job periodic read-only/reconcile pentru plăți non-terminale;
- alerte pentru `late_success_conflict`, refund eșuat, webhook blocat și account requirements;
- metrici: conversion rate, payment failures, time-to-confirm, refund rate, no-show rate, webhook lag;
- event IDs, request IDs și correlation ID per booking, fără date de card;
- procedură manuală documentată pentru incidente.

## 13. Criterii de acceptare pentru pilot

- numai Stripe Test Mode și staging;
- niciun obiect live poate fi creat;
- onboarding Connect complet pentru tenant test;
- sume fixed/percentage/full corecte și snapshotuite;
- bookingul nu se confirmă din redirect;
- webhookurile duplicate/out-of-order nu dublează confirmări/refunduri;
- hold expiră și eliberează slotul;
- late success nu produce double booking;
- anulare, reprogramare, no-show și refund respectă politica versionată;
- RLS și autorizarea tenantului testate negativ;
- audit și raport reconciliabil;
- aprobări juridică, fiscală, securitate și product înainte de orice production work.

## 14. Referințe

- mecanism existent: `lib/bookings/reservePendingHold.ts`, `lib/bookings/confirmPendingHold.ts`, `lib/bookings/reclaimExpiredHolds.ts`;
- overlap: `supabase/migrations/20260816180000_booking_overlap_concurrency.sql`;
- [Stripe Connect — charge types](https://docs.stripe.com/connect/charges);
- [Stripe webhooks](https://docs.stripe.com/webhooks);
- [Stripe PaymentIntent capture](https://docs.stripe.com/api/payment_intents/capture).
