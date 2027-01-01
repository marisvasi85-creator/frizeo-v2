# Frizeo 3.0 — Stripe Connect

**Stare:** arhitectură propusă, neimplementată
**Decizie pentru pilotul staging:** direct charges în Stripe Test Mode și Stripe-hosted onboarding pentru conturi Standard. Modelul de producție rămâne în evaluare.
**Validare necesară:** Stripe platform profile, disponibilitate regională, Connect agreement, juridic, fiscal și contabil

## 1. Obiectiv

Fiecare salon eligibil își conectează propria entitate Stripe. Clientul plătește avansul sau serviciul către salon. Frizeo orchestrează experiența și păstrează o proiecție operațională, fără a amesteca fondurile cu billingul platformei.

## 2. Alegerea tipului de charge

Stripe Connect oferă direct charges, destination charges și separate charges/transfers.

### Recomandare: direct charges

Se potrivește obiectivelor actuale deoarece:

- fiecare booking are un singur salon beneficiar;
- plata apare în soldul contului conectat;
- refundurile și chargebackurile reduc soldul contului conectat;
- salonul poate fi comerciantul vizibil pentru client;
- platforma poate colecta opțional application fee în viitor, numai după decizie juridică și comercială.

### De ce nu destination charges implicit

La destination charges plata este creată pe platformă, iar refundurile, chargebackurile și fee-urile afectează de regulă soldul platformei. Aceasta contrazice obiectivul inițial de separare și crește responsabilitatea financiară Frizeo.

### Separate charges and transfers

Nu sunt justificate în MVP: nu există split între mai mulți beneficiari, iar salonul este cunoscut înaintea plății. Ar adăuga reconciliere și risc de sold inutile.

Decizia finală nu se ia numai tehnic. Stripe recomandă alegerea în funcție de business model și platform profile. Sursa: [Stripe Connect — charge types](https://docs.stripe.com/connect/charges).

## 3. Modelul contului conectat

Pentru un proiect nou trebuie evaluat Accounts v2 și un onboarding găzduit/embedded de Stripe. Frizeo nu trebuie să colecteze sau să stocheze direct documente KYC dacă Stripe poate colecta cerințele.

Decizii înainte de implementare:

- cine colectează requirements: Stripe sau platforma;
- cine suportă fee-urile Stripe;
- cine suportă soldurile negative, disputes și chargebacks;
- ce tip de Dashboard primește salonul;
- cine este merchant/business of record;
- dacă Frizeo percepe application fee;
- ce capabilități sunt solicitate (`card_payments`, `transfers` etc.);
- țările și monedele acceptate.

Recomandare: Stripe-hosted sau embedded onboarding, requirements collection la Stripe, acces salon la instrumentele Stripe adecvate și minimizarea obligațiilor operaționale ale Frizeo. Sursa: [Stripe embedded onboarding](https://docs.stripe.com/connect/embedded-onboarding).

## 4. Onboarding și lifecycle

Stări locale conceptuale:

- `not_started`;
- `onboarding_pending`;
- `requirements_due`;
- `restricted`;
- `enabled`;
- `disabled`;
- `disconnected`.

Flux:

1. owner autentificat și autorizat inițiază onboardingul;
2. serverul creează/reutilizează contul conectat test;
3. se generează Account Link/embedded session cu return și refresh URLs staging;
4. la revenire, serverul recitește contul Stripe; nu are încredere în query string;
5. webhookurile account/capability actualizează proiecția locală;
6. colectarea se activează numai când capabilitățile necesare sunt active;
7. cerințele noi dezactivează fail-closed inițierea plăților, fără a ascunde istoricul.

## 5. Izolarea de Stripe Billing existent

Configurația trebuie să diferențieze explicit:

- platform billing secret/webhook pentru abonamente și credite Frizeo;
- Connect webhook/evenimente pentru conturi conectate și plăți booking;
- IDs ale platform Customer/Subscription versus connected Account/PaymentIntent;
- tabele și servicii de domeniu separate;
- metadata namespaces distincte.

Nu se salvează connected account ID în `subscriptions`. Nu se tratează plata bookingului în `syncStripeSubscription()`. Nu se acordă credite din evenimente Connect.

## 6. Crearea plății

Pentru direct charge, operația este creată în contextul contului conectat. Metadatele minime:

- `frizeo_domain=booking_payment`;
- `tenant_id`;
- `booking_id`;
- `payment_attempt_id`;
- `policy_version`.

Suma, moneda și connected account sunt rezolvate server-side. Metadata ajută reconcilierea, dar nu înlocuiește verificarea relațiilor din baza Frizeo.

Application fee rămâne zero în prima fază, până la o decizie separată. Dacă va fi introdusă, trebuie versionată și snapshotuită.

## 7. Webhookuri Connect

Evenimente minime de analizat pentru snapshot events:

- account/capability requirements;
- `payment_intent.succeeded`;
- `payment_intent.payment_failed`;
- `payment_intent.processing`;
- `payment_intent.canceled`;
- `charge.refunded`/`refund.created`/`refund.updated`;
- disputes create/update/close;
- payout events pentru raportare opțională.

Handlerul:

- verifică semnătura folosind raw body;
- păstrează `event.id` unic și account context;
- validează `livemode=false` în staging;
- returnează rapid 2xx și procesează idempotent;
- suportă duplicate și ordine arbitrară;
- recitește obiectul Stripe când payloadul nu este suficient;
- nu loghează secrete sau date sensibile.

Stripe recomandă webhooks pentru evenimente asincrone și verificarea semnăturii. Sursa: [Stripe webhooks](https://docs.stripe.com/webhooks).

## 8. Refunduri, disputes și responsabilitate

În direct charges, refundurile și chargebackurile afectează contul conectat. Dacă soldul este insuficient, comportamentul depinde de metoda de plată și configurația Connect. Frizeo trebuie să afișeze starea reală și să nu declare refund final înainte de `succeeded`.

Trebuie documentate contractual:

- cine aprobă refundul;
- dacă Frizeo poate iniția tehnic refundul în numele salonului;
- cine furnizează dovezi la dispute;
- cine suportă fee-urile nerambursabile și soldul negativ;
- termenul de răspuns și suport;
- ce se întâmplă dacă salonul se deconectează.

## 9. Test Mode și prevenirea mixului de medii

- modul este activ numai pe `staging.frizeo.ro`;
- numai chei `sk_test`/`pk_test` și conturi Connect test;
- `livemode` este persistat și validat pe fiecare obiect/event;
- test și live IDs nu pot coexista pe același rând;
- redirect URLs și webhook destinations sunt dedicate stagingului;
- flag global și capability tenant sunt off by default;
- production returnează indisponibil până la aprobarea explicită a fazei;
- Stripe CLI și test clocks/cards pot fi folosite numai în procedura de test.

## 10. Securitate

- secret keys numai server-side;
- owner-only pentru onboarding/disconnect;
- CSRF/state și binding user+tenant pentru return flow;
- account ID nu este acceptat din browser ca autoritate;
- idempotency keys pentru create/capture/refund;
- least privilege și API version fixată;
- audit pentru orice schimbare de account/policy/refund;
- rate limiting pentru endpointurile publice;
- RLS tenant-scoped pentru proiecțiile locale;
- secret rotation și procedură de incident.

## 11. Întrebări obligatorii înainte de implementare

1. Este salonul merchant/business of record?
2. Frizeo percepe comision per plată sau modulul este beneficiu premium?
3. Cine plătește Stripe fees și Connect fees?
4. Ce tip de cont/Dashboard și responsabilități sunt aprobate de Stripe pentru România?
5. Cine suportă disputes, negative balances și fraud?
6. Sunt necesare facturi/chitanțe emise de salon și cum se integrează?
7. Ce monede și metode de plată sunt permise în MVP?
8. Poate salonul opera refundul și direct în Stripe Dashboard? Cum reconciliem?
9. Ce se întâmplă la schimbarea entității juridice sau deconectare?
10. Ce termeni, DPA, privacy și customer support sunt necesare?

## 12. Criteriu de ieșire din faza conceptuală

Pilotul de test este autorizat separat. Activarea în producție cere aprobarea modelului de încasare, a responsabilităților, a politicii de refund, a retenției și a planului de lansare de către Product, juridic/fiscal, securitate și Stripe platform review.
