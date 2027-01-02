# Frizeo 3.0 — Authenticated staging QA

**Data:** 27 decembrie 2026  
**Bază:** `staging` `b1ab797` (PR 160)  
**Branch:** `cursor/staging-authenticated-qa`  
**Mediu:** `https://staging.frizeo.ro` și preview-ul Vercel al acestui branch  
**Supabase:** Staging `fanxxytfuhnakfdzwssd` (`Frizeo Staging`, ACTIVE_HEALTHY). Production nu a fost accesat.

Nicio funcție nu este marcată validată doar din citirea codului. Credențialele QA nu sunt în acest fișier.

## Verdict

Fluxurile de bază pentru autentificare, onboarding, programare publică, dashboard owner, dashboard frizer și izolarea între saloane au mers pe staging cu sesiuni normale.

Aplicația nu este gata de lansare publică. Recuperarea parolei nu a putut fi încheiată pe conturile QA. Copy-ul comercial, textele juridice, Phase 6 și WhatsApp rămân în afara acestui pas.

## Resurse QA

Create prin signup, onboarding și administrarea Frizeo. Ambele saloane sunt scoase din director (`directory_listed = false`) și nu apar în `/frizerii`.

| Resursă | Identificare | Rol |
|---|---|---|
| Salon QA A | `qa-owner-a-salon`, tenant `97301c5f-37e4-49c8-bbed-98950ec15bac` | Owner și frizer invitat |
| Salon QA B | `qa-owner-b-salon`, tenant `ec331954-ab40-4940-9748-dd7ee8b5bd9b` | Owner independent |
| Frizer QA A | slug `qa-owner-a` plus frizerul invitat | Invitație acceptată |
| Client sintetic | nume `QA Client`, telefon `0700000199` | Programări și recenzie |

Serviciile și programul implicite au fost păstrate. Parolele sunt generate și păstrate în afara git, a chatului și a GitHub. Adresele QA folosesc un domeniu rezervat, ca să nu ajungă mesaje la persoane reale.

Saloanele mai vechi `qa-del-a` … `qa-del-d` nu au fost modificate și nu au fost șterse.

## Fluxuri testate

| Flux | Rezultat | Observație |
|---|---|---|
| Înregistrare Salon A și Salon B | PASS | Conturi noi pe staging |
| Login și logout | PASS | Owner A, owner B, frizer |
| Recuperare parolă | BLOCKED | Cererea a răspuns cu eroarea generică. Supabase Auth a respins domeniul rezervat al adresei QA (`email_address_invalid`). Nu există inbox QA controlat, deci linkul nu a putut fi deschis. |
| Onboarding salon | PASS | Tenant propriu, servicii și program implicite |
| Invitație și activare frizer | PASS | Invitația a fost acceptată. Inboxul invitației nu a fost citit. |
| Navigare dashboard owner | PASS | Pagini owner deschise pe desktop și pe 390 px |
| Echipă, servicii, program, setări salon | PASS | Salonul a fost salvat și scos din director |
| Calendar și programări | PASS | Listă, editare, anulare |
| Notificări și preferințe | PASS | Preferința s-a salvat și a fost readusă |
| Statistici | PASS | Pagina de rapoarte s-a deschis |
| Recenzii | PASS | Recenzia a fost salvată și apare la owner, 1 recenzie publică, medie 5.0 |
| Login frizer | PASS | |
| Programări proprii | PASS | Frizerul nu vede programările ownerului |
| Program de lucru frizer | PASS | Pagina s-a deschis |
| Rute rezervate ownerului | PASS | Accesul direct redirecționează la dashboard, fără mesaj |
| Programare publică | PASS | Salon, frizer, serviciu, dată, oră, trimitere |
| Confirmare în dashboard | PASS | Programarea apare la owner |
| Reprogramare | PASS | |
| Anulare și eliberarea slotului | PASS | Slotul a putut fi reluat |
| Programare duplicată | PASS | A doua încercare a fost respinsă cu „Slot ocupat” |
| Recenzie după vizită | PASS | Pentru eligibilitate, o programare QA a fost mutată pe 26 decembrie 2026 |
| Izolare Salon A / Salon B | PASS | Owner B nu vede programările Salonului A. Sesiuni normale, fără service role. |
| RLS cu sesiune normală | PASS | Owner A vede doar programările tenantului A. Owner B vede 0 programări ale lui A. Fiecare vede doar slug-ul propriu. |
| Responsive dashboard, calendar, formulare | PASS | 1280 px și 390 px. Două defecte mobile au fost remediate pe preview. |

## Defecte

| Prioritate | Defect | Stare |
|---|---|---|
| P2 | Pe telefon, dialogul de editare a programării tăia ultima zi a săptămânii, iar bara de jos acoperea conținutul. | Remediat în `EditBookingModal.tsx`. Verificat pe preview la 390 px și 1280 px. Test: `tests/booking-edit-mobile.test.mjs`. |
| P2 | Pe telefon, cardul unei programări trecute suprapunea „Solicită o recenzie” peste serviciu, oră și dată. | Remediat în `BookingsGroupedList.tsx`. Verificat pe preview. Test: `tests/booking-list-mobile.test.mjs`. |

Nu s-a făcut redesign și nu s-a adăugat funcționalitate nouă.

## Lăsate pentru coordonare

| Problemă | De ce nu a fost modificată |
|---|---|
| Pagina de confirmare nu arată serviciul, data și ora | `app/booking/confirmed/[bookingId]/BookingConfirmedClient.tsx` este în PR 155 |
| Programările anulate dispar din listă, fără etichetă de anulare | Observație funcțională, neridicată la un fix în acest pas |
| Filtrul de frizer listează și alte nume; selectarea ownerului nu arată programări străine | Izolarea datelor a ținut. Eticheta filtrului rămâne de clarificat. |
| Refuzul rutelor de owner este silențios | Redirect, fără mesaj |
| Salvarea salonului nu arată un text de confirmare | Observație |
| Butonul de invitație poate rămâne pe „Se trimite…” până la reîncărcare | După reîncărcare, invitația era în așteptare |

## Supabase și Vercel

- Proiect verificat: Staging `fanxxytfuhnakfdzwssd`.
- Date QA create prin fluxurile aplicației.
- O programare QA a fost mutată cu SQL pe 26 decembrie 2026, ca recenzia să poată fi testată după încheierea vizitei. Nu s-a aplicat nicio migrare. RLS nu a fost dezactivat. Nu s-au șters date existente.
- Nicio variabilă Vercel nu a fost creată sau schimbată.
- Stripe nu a fost modificat. WhatsApp nu a fost activat.

## Verificări automate

- `npx tsc --noEmit`: trecut
- `npm run build`: compilare, TypeScript și 161 de pagini. Generarea statică a logat `Invalid API key` pentru director și testimoniale, pentru că mediul local nu are cheia service role de staging.
- `npm test`: 450 teste, 447 trecute, 3 eșuate. Aceleași 3 eșecuri există pe staging nemodificat: telefonul din `company-contact`, notificarea Meta OAuth, `platform-assistant-gemini-retry`.

## Probleme rămase

- Recuperarea parolei rămâne BLOCKED până există un inbox QA pe care Supabase Auth îl acceptă.
- Livrarea emailurilor de programare și de recenzie nu a fost verificată. Lista `FRIZEO_3_STAGING_REVIEW_EMAILS` nu a putut fi citită.
- Plățile client, checkout-ul Stripe și Phase 6 nu au fost retestate aici.
- Copy-ul comercial și textele juridice rămân blocate pe aprobarea catalogului și pe validarea juridică.

## Stabilitate

Pe staging, un salon nou poate fi creat, un frizer poate fi invitat, o programare publică poate fi făcută, mutată și anulată, iar al doilea salon nu vede datele primului. Defectele mobile confirmate pe programări sunt remediate pe preview-ul acestui branch. Recuperarea parolei și livrarea emailurilor rămân neverificate.

## 28 decembrie 2026 — protecția notificărilor

PR 161 a fost integrat în `staging` (`fd321f0`). Vercel a publicat commitul pe `https://staging.frizeo.ro`.

Pe staging, emailul, SMS-ul, emailul de marketing și resetarea parolei sunt blocate înainte de furnizor dacă destinatarul nu este în `FRIZEO_STAGING_QA_EMAILS`, `FRIZEO_3_STAGING_REVIEW_EMAILS` sau `FRIZEO_STAGING_QA_PHONES`. Fără listă, trimiterea este blocată. Logul marchează blocarea și nu o raportează ca livrare. Un job blocat din outbox sau din invitațiile de recenzie nu se reîncearcă. Production nu folosește această listă.

Coada `booking_notification_outbox` nu avea joburi pending. `salon_review_invites` avea un rând deja marcat `sent`. Nu s-a retrimis nimic.

`platform-assistant-gemini-retry` trece după ce testele rezolvă `server-only` ca modul de server. `company-contact` și notificarea Meta OAuth rămân eșuate pe staging. Remedierile lor sunt deja pe PR 154, în `lib/assistant/knowledge/articles.ts` și `tests/frizeo-v2-meta-oauth.test.mjs`, și au fost lăsate pentru coordonare.

Livrarea în inbox rămâne BLOCKED: conturile QA existente folosesc un domeniu rezervat, iar nu există încă o adresă Zoho controlată pentru acest test.
