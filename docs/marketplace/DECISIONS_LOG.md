# Frizeo 3.0 — Decisions Log

**Actualizat:** 14 decembrie 2026

Registrul separă deciziile aprobate de propuneri. `Aprobată ca direcție` autorizează planificarea tehnică, nu schimbarea production, Stripe Live sau contractelor. `Propusă` și `Deschisă` nu autorizează implementarea comercială.

## Decizii aprobate

### D-001 — Booking, marketplace și reputație gratuite

- **Stare:** Aprobată ca direcție comercială
- **Decizie:** bookingul este gratuit și nelimitat; marketplace-ul, profilurile publice și recenziile rămân gratuite.
- **Consecință:** limita actuală de booking se elimină controlat, fără eliminarea protecțiilor operaționale și anti-abuz.

### D-002 — Abonamente, entitlements și solduri la nivel de salon

- **Stare:** Aprobată ca direcție
- **Decizie:** salonul (`tenant_id`), nu frizerul, deține abonamentul, entitlements și soldurile.
- **Consecință:** consumul tuturor membrilor afectează salonul, cu vizibilitate și audit pentru owner.

### D-003 — Separarea entitlementurilor de consum

- **Stare:** Aprobată conceptual
- **Decizie:** entitlementul controlează accesul; soldul/cota controlează consumul.
- **Consecință:** UI nu poate acorda acces, iar un ledger nu înlocuiește autorizarea.

### D-004 — Catalogul Free, Pro, Pro+ și Custom

- **Stare:** Aprobată ca direcție comercială
- **Decizie:** Free: 0 lei/până la 5 frizeri; Pro: 79 lei/1 frizer; Pro+: 199 lei/3 frizeri; Custom: peste 5 frizeri, ofertă.
- **Consecință:** catalogul trebuie versionat; valoarea planurilor plătite vine din premium/consum, deoarece Free are mai multe locuri decât Pro și Pro+.
- **Protecție:** downgrade-ul nu șterge și nu dezactivează automat frizeri fără o politică explicită.

### D-005 — Demo premium pentru Free

- **Stare:** Aprobată ca direcție; parametrii sunt deschiși
- **Decizie:** Free primește acces demonstrativ la funcționalități premium.
- **Consecință:** demo este entitlement separat, măsurabil și revocabil, nu abonament Stripe.
- **Deschis:** funcțiile, durata, cotele, resetarea și regula de reeligibilitate.

### D-006 — SMS pentru oferta nouă

- **Stare:** Aprobată ca direcție comercială
- **Decizie:** SMS este disponibil exclusiv prin achiziție suplimentară pentru noua ofertă.
- **Consecință:** niciun SMS inclus nu se deduce din planurile noi; beneficiile legacy sunt tratate separat.

### D-007 — Protejarea abonaților existenți

- **Stare:** Aprobată
- **Decizie:** beneficiile contractate de abonații existenți se păstrează prin cohorte legacy explicite.
- **Consecință:** migrarea la oferta nouă nu se face implicit; Stripe webhook și downgrade nu pot șterge entitlementurile legacy.

### D-008 — Solduri distincte

- **Stare:** Aprobată conceptual
- **Decizie:** WhatsApp tranzacțional, SMS și Marketing AI au solduri/ledgers distincte.
- **Consecință:** granturile, debitarea, expirarea și raportarea nu se amestecă; nu există conversie între solduri fără o decizie nouă.

### D-009 — Stripe pentru billing Frizeo

- **Stare:** Aprobată ca direcție
- **Decizie:** Stripe gestionează abonamentele Frizeo și achizițiile suplimentare.
- **Consecință:** produse/prețuri, checkout, webhook inbox și reconciliere sunt separate de Stripe Connect și se modifică numai într-o etapă autorizată.

### D-010 — Suita premium

- **Stare:** Aprobată ca direcție de produs
- **Decizie:** Marketing AI, Asistent AI, Frizeo Email, statistici și automatizări formează suita premium.
- **Consecință:** fiecare capabilitate primește entitlement, usage/cost attribution și politică de consum înainte de lansare.

### D-011 — Identitate profesională permanentă

- **Stare:** Aprobată conceptual
- **Decizie:** frizerul are identitate internă permanentă, separată de relația sa cu salonul.
- **Consecință:** apartenența devine membership temporal; schema exactă este proiectată în faza marketplace.

### D-012 — Transfer cu reputație, fără datele comerciale ale salonului

- **Stare:** Aprobată conceptual
- **Decizie:** frizerul își păstrează contul, profilul și reputația personală eligibilă la transfer, dar nu mută clienți, programări comerciale, prețuri, încasări, notițe, analytics sau campanii ale salonului.
- **Consecință:** accesul vechi se revocă, auditul rămâne, iar programările viitoare au flux explicit.

### D-013 — Recenzii distincte și autor verificat

- **Stare:** Aprobată conceptual
- **Decizie:** recenziile salonului și ale frizerului sunt distincte; sunt acceptate și vizite fără booking Frizeo dacă autorul este verificat, iar tipul verificării este afișat.
- **Consecință:** ratingurile nu se amestecă și nu sunt cumpărabile prin premium.

### D-014 — Politica de integritate a recenziilor

- **Stare:** Aprobată conceptual
- **Decizie:** deduplicare, actualizarea recenziei existente, rate limiting, raportare, răspuns și moderare auditată sunt obligatorii.
- **Consecință:** ștergerea/ascunderea are motiv și istoric; identitatea publică poate fi minimizată fără a renunța la verificarea internă.

### D-015 — Pagini publice și marketplace

- **Stare:** Aprobată ca direcție
- **Decizie:** se dezvoltă paginile publice existente, portofoliul, codurile QR și marketplace-ul `/frizerii`.
- **Consecință:** profilul poate fi public chiar dacă bookingul online este dezactivat; SEO/canonical/structured data urmează identitatea permanentă.

### D-016 — Cost și rentabilitate în Super Admin

- **Stare:** Aprobată ca direcție
- **Decizie:** consumul furnizorilor, costul verificabil și venitul atribuit sunt monitorizate per tenant/capability/cohortă.
- **Consecință:** tarifele au versiune și sursă; costurile necunoscute sunt marcate necunoscute, nu estimate arbitrar.

### D-017 — Integrările sociale sunt proiect protejat

- **Stare:** Aprobată
- **Decizie:** Meta, TikTok și Google Business rămân proiect separat.
- **Consecință:** fără merge general main↔staging și fără rescriere în Phase 1; promovarea este selectivă după review tehnic, privacy și operațional.

### D-018 — Separarea domeniilor financiare

- **Stare:** Aprobată conceptual
- **Decizie:** abonamentele Frizeo, consumabilele și plățile client→salon au obiecte, webhooks, ledger și raportare separate.
- **Consecință:** o plată de booking nu schimbă planul și nu alimentează soldurile Frizeo.

### D-019 — Modul viitor Payments & Deposits

- **Stare:** Implementare autorizată pentru pilotul staging, exclusiv în Stripe Test Mode.
- **Decizie:** Stripe Connect, avansurile și plățile integrale formează un modul ulterior independent.
- **Constrângeri:** flag implicit off, staging și Stripe Test Mode; review juridic/fiscal și de securitate înainte de production.

### D-020 — Confirmarea bookingului plătit

- **Stare:** Aprobată conceptual pentru modulul ulterior
- **Decizie:** bookingul cu plată obligatorie se confirmă numai după verificarea server-side a plății, de regulă prin webhook idempotent.
- **Consecință:** redirectul clientului nu confirmă; late success are reconciliere separată.

### D-021 — Reutilizarea holdului existent

- **Stare:** Aprobată conceptual pentru modulul ulterior
- **Decizie:** fluxul de plată reutilizează holdul pending existent de 10 minute și eliberarea holdurilor expirate.
- **Deschis:** durata pentru metode asincrone și extensia controlată a holdului.

### D-022 — Politica de plată per serviciu

- **Stare:** Aprobată conceptual pentru modulul ulterior
- **Decizie:** un serviciu poate avea `none`, avans fix, procentual sau plată integrală.
- **Consecință:** prețul și politica sunt snapshotuite și versionate la inițiere.

### D-023 — Production gate

- **Stare:** Aprobată
- **Decizie:** nicio cheie, webhook, produs Stripe, cont Connect, migrare sau funcție Frizeo 3.0 nu se schimbă în production fără etapă explicită și aprobări corespunzătoare.

## Propuneri care necesită validare

### P-001 — Plan Business

- **Stare:** Propusă
- **Propunere:** 329 lei/lună, până la 5 frizeri.
- **De validat:** diferențierea față de Free, beneficiile, costul inclus, TVA/comunicare și efectul asupra Custom.

### P-002 — Cote WhatsApp tranzacțional

- **Stare:** Propusă
- **Propunere:** 300 / 900 / 1.500 mesaje, probabil pentru Pro / Pro+ / Business.
- **De validat:** maparea, unitatea facturată, prețul furnizorului, ferestrele Meta, overage, expirarea și fair-use.

### P-003 — Reutilizarea ledgerului din staging

- **Stare:** Propusă tehnic
- **Propunere:** reutilizarea modelului append-only, idempotent și tenant-scoped existent pe staging.
- **Gate:** extragere din schema integrărilor, review RLS/concurență/expirare și ledgers separate pe tip de sold; fără cherry-pick global.

### P-004 — Direct charges Stripe Connect

- **Stare:** Propusă
- **Propunere:** direct charges ca model implicit pentru primul pilot, deoarece plata are un singur salon beneficiar.
- **Alternative:** destination charges; separate charges and transfers.
- **Gate:** validarea platform profile, merchant of record, fees, losses, disputes și fiscalitate.

### P-005 — Onboarding Connect

- **Stare:** Propusă
- **Propunere:** onboarding Stripe-hosted sau embedded, cu Stripe responsabil pentru requirements.
- **Gate:** confirmarea tipului de cont și a contractului disponibil pentru România.

### P-006 — Politica de anulare și refund

- **Stare:** Propusă, necesită review juridic
- **Propunere:** politica aparține salonului, este versionată și acceptată înainte de plată; anularea salonului produce implicit refund integral; client/no-show urmează configurația legal validată.
- **Document:** [CANCELLATION_AND_REFUND_POLICY.md](./CANCELLATION_AND_REFUND_POLICY.md)

## Întrebări deschise înainte de Phase 1

1. Ce funcții, durată și cote include demo-ul Free?
2. Planul Business este aprobat la 329 lei și care este diferențiatorul său față de Free?
3. Ce beneficii exacte și ce termeni are fiecare cohortă de abonați existenți?
4. Ce se întâmplă cu un tenant care trece la Pro/Pro+ și are deja 4–5 frizeri activi?
5. Se păstrează permanent prețurile 79/199 pentru cohortele actuale sau doar beneficiile?
6. Care este furnizorul WhatsApp și care este costul verificat per categorie/conversație/mesaj?
7. Care este unitatea comercială Marketing AI și cum se tratează schimbarea modelului AI?

## Întrebări deschise pentru Payments & Deposits

1. Cine este merchant/business of record și cine suportă fee-urile, soldul negativ și disputele?
2. Există application fee Frizeo?
3. Ce tip de cont Connect și Dashboard se folosește?
4. Ce țări, monede și metode de plată intră în MVP?
5. Care este durata holdului pentru metode asincrone?
6. Cum facturează salonul serviciul și avansul?
7. Cine poate iniția refunduri și cu ce limite de rol/sumă?
8. Cum se tratează deconectarea sau schimbarea entității juridice a salonului?

## 25 decembrie 2026 · Oferta de staging Phase 6

- Cerut pentru implementare pe staging: Free până la cinci frizeri noi, programări nelimitate, Pro 69 + 39 lei, Welcome Pack unic, cote per salon și fără trial automat. Păstrăm contractele istorice.
- Propus pentru validare: invitațiile neexpirate rezervă locuri în oferta de checkout. Acordările manuale împart bugetul lunar cu pachetul de bun venit. Oferta promoțională rămâne oprită.
- Deschis: marja după costuri reale, tarif Meta, contabilitate, politica de refund, schimbarea modelelor AI și lansarea. Niciun acord pentru producție.

## 25 decembrie 2026 · WhatsApp Business · decizie arhitecturală aprobată

Frizeo Messaging App folosește exclusiv WhatsApp Cloud API oficial, Meta Tech Provider și Embedded Signup. Coexistence se oferă numai pentru conturi WhatsApp Business eligibile. Salonul sau frizerul independent își conectează propriul număr. Primul model acceptă un număr principal per tenant. Modelul de expeditor păstrează asocierea opțională la frizer pentru rutare ulterioară după programare. Nu folosim numărul central Frizeo pentru mesajele saloanelor, nici ca rezervă. Excludem automatizările WhatsApp Web.

Această decizie înlocuiește propunerea de expeditor central. Preferința comercială este un Solution Partner care facturează centralizat fără costuri fixe semnificative per salon. Prima evaluare este Gupshup, inclusiv opțiunea Meta Multi-Partner Solution. Parteneriatul, prețurile, eligibilitatea și facturarea sunt neconfirmate. Niciun contract autorizat. Cotele P-002 și toate ofertele WhatsApp anterioare rămân suspendate, inclusiv Welcome Pack, promoții manuale, Pro lunar și top-ups. Celelalte componente Phase 6 avansează independent.

## Phase 6A — WhatsApp Business, 25 decembrie 2026

Decizie aprobată pentru staging. Fiecare salon folosește un număr propriu prin Embedded Signup. Fără expeditor central. Pilot exclusiv Demo Barber Salon. Arhitectura și limitele implementării sunt documentate în [WhatsApp](WHATSAPP_ARCHITECTURE.md). Activarea depinde de verificarea fluxului real.
