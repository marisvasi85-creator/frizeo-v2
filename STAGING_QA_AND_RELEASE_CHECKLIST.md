# Frizeo 3.0 — Staging QA and release checklist

**Data:** 27 decembrie 2026  
**Bază:** `staging` `fd321f024640d59ff52db1d0d14ada0ac3bbb137` (PR 161)  
**Scop:** separă ce este validat pe staging de ce mai cere catalog, email controlat sau validare juridică. Rezultatele autentificate sunt în `STAGING_AUTHENTICATED_QA_REPORT.md`.

Phase 6 Commercial nu este finalizat. Draftul PR 154 rămâne deschis și nu a fost modificat. WhatsApp rămâne o integrare independentă și nu blochează lansarea celorlalte funcții.

Stările de mai jos descriu codul de pe staging și verificările deja făcute. Migrările aplicate, webhookurile și joburile de fundal nu au fost reconfirmate în dashboarduri în acest pas.

## Acces de test

QA-ul autentificat din 27 decembrie 2026 a creat saloanele `qa-owner-a-salon` și `qa-owner-b-salon` pe Supabase Staging. Ambele sunt scoase din director. Credențialele nu sunt în git.

### Ce rămâne neverificat

- Recuperarea parolei și livrarea în inbox: este nevoie de o adresă Zoho controlată. Adresele `example.invalid` nu se mai folosesc pentru teste de livrare.
- Pe staging, trimiterile reale cer `FRIZEO_STAGING_QA_EMAILS` sau `FRIZEO_STAGING_QA_PHONES`. Fără listă, furnizorul nu este apelat.
- Checkout Stripe și plățile client.

### Cum se reia accesul

1. Creează în **Supabase Staging** (`fanxxytfuhnakfdzwssd`), nu în Production, două saloane izolate:
   - Salon A: un owner și un frizer invitat, cu serviciu, program și o programare de test.
   - Salon B: un owner separat, fără date comune cu Salon A.
2. Păstrează parolele într-un manager de parole. Nu le pune în chat, GitHub, `CURRENT_TASKS.md` sau un fișier din repo.
3. Pentru Cursor Cloud și Codex, pune aceleași credențiale ca secrete locale ale mediului, cu nume stabile:
   - `FRIZEO_QA_OWNER_EMAIL`
   - `FRIZEO_QA_OWNER_PASSWORD`
   - `FRIZEO_QA_BARBER_EMAIL`
   - `FRIZEO_QA_BARBER_PASSWORD`
   - `FRIZEO_QA_OTHER_OWNER_EMAIL`
   - `FRIZEO_QA_OTHER_OWNER_PASSWORD`
4. Pentru rularea locală, copiază variabilele **Staging** din Vercel în `.env.local`, care este deja ignorat de git. Sursa de nume este `.env.example`. Nu copia valorile Production.
5. Confirmă că `NEXT_PUBLIC_SUPABASE_URL` al stagingului este proiectul Staging. `phase1Enabled()` se activează numai pe acel proiect și pe un deploy staging.
6. Pentru recuperarea parolei, adaugă în Supabase Auth → URL Configuration redirectul `https://staging.frizeo.ro/auth/callback` și `https://staging.frizeo.ro/reset-password`. Site URL de producție rămâne neschimbat.
7. Pentru plăți, folosește numai Stripe **Test Mode** și cheile deja destinate stagingului: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `FRIZEO_3_CONNECT_STRIPE_KEY`, `FRIZEO_3_CONNECT_WEBHOOK_SECRET`. Nu atinge Stripe Live.
8. Pentru emailuri de recenzie pe staging, lista aprobată este `FRIZEO_3_STAGING_REVIEW_EMAILS`. Fără ea, formularul răspunde neutru și nu trimite.

Fluxul reutilizabil, după ce secretele există: login pe `https://staging.frizeo.ro`, exercițiu pe Salon A, apoi același ecran autentificat ca ownerul Salonului B ca să confirmi că datele nu se văd între saloane. Testele din `tests/` rămân sursa automată; nu se rescriu pentru a acoperi același comportament.

## Teste existente

`npm test` rulează `tests/*.test.mjs`. Sunt 54 de fișiere. Nu există Playwright în scriptul de test. Testele SQL tranzacționale sunt în `tests/sql/` și nu fac parte din `npm test`.

| Zonă | Teste existente | Ce nu acoperă |
|---|---|---|
| Programare publică | `public-booking-one-shot`, `public-service-price`, `public-release-remediation`, `cancel-releases-slot`, `confirm-pending-hold`, `duplicate-booking-guards` | Trimiterea reală a unei programări pe staging |
| Acces frizer | `barber-booking-access`, `barber-access-quick-approval`, `barber-access-request-email` | Loginul real și dashboardul frizerului |
| Recenzii | `salon-reviews`, `salon-review-policy`, `salon-review-invites`, `review-request-email` | Moderarea vizuală cu un cont autentificat |
| Abonamente și consumabile | `frizeo3-entitlements`, `frizeo3-consumables`, `billing-refund`, `tests/sql/frizeo3-*.sql` | Checkout Stripe live-in-browser |
| Marketing AI | `marketing-ai`, `marketing-ai-publish-handoff` | Generarea cu un furnizor real |
| Email | `booking-ics-email`, `booking-notification-outbox`, `public-email-paths`, `proxy-email-routing` | Inboxul real și Frizeo Email |
| Izolare | `lifecycle-product-isolation`, `signup-dpa-isolation`, `dpa-acceptance` | Două sesiuni de browser pe saloane diferite |
| Plăți | `tests/sql/frizeo3-connect-deposits.sql` | Onboarding Connect și un card de test în browser |

## Funcții

Prioritățile folosesc scala auditului public: P0 blochează lansarea publică, P1 blochează un flux important, P2 este o verificare de regresie, P3 nu blochează.

### Remedieri publice — validate pe staging după deploy-ul `93ed9ad`

Vercel a încheiat deploy-ul commitului `93ed9ada55ca6ebd0a76b796471985e77e3c3089` pe 27 decembrie 2026, 10:25, ora României. `https://staging.frizeo.ro/frizerii` servește textul nou al hărții. Smoke-ul din browser, pe 390 px și 1280 px, a confirmat meniul mobil, bannerul de cookies, rezumatul programării, textul hărții și ruperea URL-urilor din `/privacy`. Programarea nu a fost trimisă.

| Funcție | Stare | Dependențe | Teste existente | Test manual | Acceptare | Blocaj lansare | Prioritate | Responsabil |
|---|---|---|---|---|---|---|---|---|
| Meniu mobil marketing | Validat pe staging | Niciuna | `public-release-remediation` | Repetă numai dacă header-ul se schimbă | Linkurile publice sunt accesibile și meniul se închide după navigare | Nu | P1 | Cursor |
| Banner cookies | Validat pe staging; consimțământul rămâne | `localStorage` | același test | Repetă numai dacă bannerul se schimbă | După derulare, CTA-ul rămâne accesibil; Accept și Doar esențiale rămân | Nu | P1 | Cursor |
| Rezumat programare | Validat pe staging, fără trimiterea programării | Slot public | același test | Repetă numai dacă formularul public se schimbă | Rezumatul arată serviciul, data și ora; eticheta este Mențiuni | Nu | P2 | Cursor |
| Hartă marketplace | Validat pe staging | Datele salonului demo | același test | Repetă numai dacă directorul se schimbă | Fără lat/lng; o recenzie singulară este „1 recenzie a salonului” | Nu | P2 | Cursor |
| Pagini legale pe mobil | Validat pe staging pentru `/privacy` | Niciuna | același test | Repetă pe `/terms` dacă layout-ul legal se schimbă | URL-ul OAuth este complet, pe mai multe rânduri | Nu | P2 | Cursor |

### Produs autentificat — verificat în browser pe staging, 27 decembrie 2026

| Funcție | Stare | Dependențe | Teste existente | Test manual | Acceptare | Blocaj lansare | Prioritate | Responsabil |
|---|---|---|---|---|---|---|---|---|
| Login și reset parolă | Login și logout PASS. Reset BLOCKED | Inbox Zoho controlat și lista QA de staging | `rate-limit`, `staging-notification-guard` | Reluat numai după ce adresa controlată este pe lista QA | Sesiunea intră în `/admin`; resetul ajunge în inboxul controlat | Da, până la un reset încheiat | P0 | Proprietarul proiectului |
| Onboarding salon | PASS pe staging | Cont owner nou | `signup-dpa-isolation` | Repetă numai dacă signup-ul se schimbă | Salonul primește tenant propriu pe Free | Nu, pentru fluxul deja parcurs | P1 | Cursor |
| Dashboard owner | PASS pe staging | Rol owner | — | Repetă dacă dashboardul se schimbă | Vede programările și echipa proprii | Nu | P0 | Cursor |
| Dashboard frizer | PASS pe staging | Invitație acceptată | `barber-booking-access` | Repetă dacă rolurile se schimbă | Nu vede paginile de owner; rutele directe redirecționează | Nu | P0 | Cursor |
| Echipă | PASS pe staging | Owner | `barber-access-*` | Inboxul invitației nu a fost citit | Frizerul ajunge în salonul care l-a invitat | Nu pentru activare; emailul rămâne neverificat | P1 | Cursor |
| Servicii și program | PASS pentru paginile implicite | Rol cu profil de frizer | `service-delete` | O modificare de interval nu a fost retestată separat după salvarea programului implicit | Sloturile publice reflectă programul | Nu pentru deschiderea paginilor | P1 | Cursor |
| Programări, anulare, reprogramare | PASS pe staging | Serviciu și program | `cancel-releases-slot`, `duplicate-booking-guards`, `booking-edit-mobile`, `booking-list-mobile` | Defectele mobile sunt remediate pe preview-ul PR-ului de QA | Slotul eliberat poate fi reluat; duplicatul este respins | Nu pentru fluxul de bază | P0 | Cursor |
| Recenzii salon și frizer | PASS pentru o recenzie de salon | Vizită încheiată | `salon-reviews`, `salon-review-*` | Emailul de solicitare nu a fost verificat | Recenzia rămâne la salonul corect | Nu pentru salvarea din link | P1 | Cursor |
| Notificări și preferințe | PASS pentru salvarea preferinței | Email staging | `booking-notification-outbox` | Trimiterea reală nu a fost verificată | Setarea se salvează pentru salonul curent | Nu pentru UI | P1 | Proprietarul proiectului pentru inbox; Cursor pentru UI |
| Abonamente și consumabile | Phase 1–2 pe staging | Stripe Test Mode | `frizeo3-entitlements`, `frizeo3-consumables` | Deschide Abonament și Solduri fără checkout live | Free/Pro/Pro+ afișate; Business rămâne marcat provizoriu | P0 pentru concordanța prețurilor publice | Proprietarul proiectului |
| Marketing AI | `/admin/marketing-ai` | Phase 4, cheie AI, credite | `marketing-ai` | Deschide pagina; nu genera conținut plătit fără sold de test | Pagina cere entitlementul salonului curent | P1 | Codex pentru Phase 6; Cursor pentru smoke |
| Frizeo Email | `/api/email/sso`, platform admin | `PLATFORM_ADMIN_EMAILS` | teste de email pentru programări, nu pentru produsul intern | Loginul de platformă deschide email.frizeo.ro numai dacă domeniul de staging este configurat | Un salon obișnuit nu primește accesul de platformă | Nu blochează bookingul | P2 | Proprietarul proiectului |
| Plăți și avansuri | Phase 5, Stripe Test Mode | `FRIZEO_3_CONNECT_PAYMENTS=true` și chei de test | `tests/sql/frizeo3-connect-deposits.sql` | Card de test pe un serviciu cu avans, apoi anulare | Programarea se confirmă doar după plata verificată | Da pentru lansarea cu avans; nu pentru lansarea fără plăți client | P0 condiționat | Proprietarul proiectului |
| Izolare și permisiuni | PASS pe staging, sesiuni normale | Două saloane | teste de izolare pe cod și SQL | Owner B nu a văzut programările Salonului A; RLS a întors doar tenantul sesiunii | Niciun rând din celălalt tenant | Nu pentru programări | P0 | Cursor |

### Lansare publică — încă deschise

| Funcție | Stare | Dependențe | Teste existente | Test manual | Acceptare | Blocaj lansare | Prioritate | Responsabil |
|---|---|---|---|---|---|---|---|---|
| Copy comercial public | Neconcordanțe documentate | PR 154 și o decizie de catalog | `COMMERCIAL_COPY_AFTER_PHASE6.md` | Recitește homepage, pricing, FAQ, contact după integrarea 154 | O singură ofertă pe toate paginile | Da | P0 | Codex pentru PR 154; proprietarul pentru catalog |
| Termeni, confidențialitate, cookies | Textele vechi încă publice | Validare juridică | `legal-integrations`, `company-contact` | Nu se publică text nou înainte de validare | Termenii descriu aceeași ofertă ca pricing | Da | P0 | Proprietarul proiectului |
| Anulare, avans, rambursare | Șablon, nu politică publică | Decizie de lansare cu sau fără avans | SQL Connect | Dacă avansul rămâne oprit în producție, marketingul nu îl promite | Politică publică versionată înainte de activarea plăților client | Da pentru plăți client | P0 | Proprietarul proiectului |
| Phase 6 Commercial | Draft PR 154, neintegrat | Bază staging actuală | testele draftului, nevalidate aici | Nu se declară finalizat după acest checklist | PR 154 integrat și reverificat | Da pentru oferta nouă; nu pentru menținerea ofertei D-004 | P0 | Codex |
| WhatsApp | Indisponibil comercial | PR 155, după 154 | nu se extind aici | Nu apare ca serviciu cumpărabil | Niciun CTA nu promite notificări WhatsApp | Nu blochează restul | P3 | Codex |
| Producție | `main` neschimbat | Aprobare separată | — | Nu se face în acest pas | Deploy Production numai după QA staging și aprobare | Da | P0 | Proprietarul proiectului |

## Ordinea următoare

1. Smoke-ul public și QA-ul autentificat din 27 decembrie 2026 sunt înregistrate.
2. Resetul de parolă și inboxul de email rămân de închis cu un cont pe care Auth și emailul de staging le acceptă.
3. PR-ul de QA autentificat rămâne deschis până la review. Nu se face merge în acest pas.
4. Codex continuă PR 154 fără a-l amesteca cu acest checklist.
5. Proprietarul validează catalogul și textele juridice înainte de orice lansare Production.
