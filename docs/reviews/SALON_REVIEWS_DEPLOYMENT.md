# Lansare recenzii salon

Nu lansa în producție din acest branch. Nu rula migrarea pe baza de producție până la aprobare.

## Ordine

1. Deschide PR-ul către `staging`, nu către `main`.
2. Aplică pe Staging migrarea `supabase/migrations/20261209160000_salon_review_invites.sql`.
   Este aditivă: coloană `review_token`, tabele `salon_review_settings`, `salon_review_invites`, `salon_review_events`. Nu șterge recenzii.
3. Deploy pe staging. Nu seta `STAGING_BACKGROUND_JOBS_ENABLED` până nu vrei emailuri de test.
4. Cron nou, același secret ca restul: `GET https://frizeo.ro/api/cron/salon-review-invites`, la fiecare 10 minute, cu headerul `Authorization: Bearer <CRON_SECRET>`. Fără cron, emailul automat nu pleacă. Solicitarea manuală, copierea și WhatsApp merg fără cron. Pentru staging, folosește `https://staging.frizeo.ro/api/cron/salon-review-invites` și activează explicit joburile de staging numai în timpul testului.
5. Smoke pe staging, cu o programare și un email de test:
   - formularul nu are nota 5 selectată;
   - pending, anulat și no-show nu primesc link;
   - butonul public răspunde generic și pentru un email inexistent;
   - activarea automată nu trimite programări mai vechi de 36 de ore;
   - răspunsul și raportarea încă merg.
6. După staging, același migrare și același cron pe producție, într-o fereastră aprobata. Solicitările automate rămân oprite până când fiecare salon le pornește.
7. Aplică apoi `supabase/migrations/20261211120000_barber_reviews.sql`. Migrarea este aditivă și nu transformă sau modifică recenziile salonului deja existente.

## Variabile

Nu este nevoie de o cheie nouă. Emailul folosește `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` deja folosite de confirmări. Cronul folosește `CRON_SECRET`.

## Cost

Emailurile noi sunt tranzacționale, câte unul per programare eligibilă cu adresă, doar după activare. Nu se adaugă SMS. Nu se adaugă un furnizor nou. Cronul face un lot de cel mult 20 de trimiteri.

## Rollback

1. Oprește cronul de recenzii.
2. Dezactivează „Trimite automat email” în saloanele care l-au pornit.
3. Redeploy la build-ul anterior. Linkurile vechi cu token de anulare continuă să deschidă formularul vechi.
4. Nu șterge tabelele în grabă. Dacă trebuie revenit la schemă, coloana și tabelele noi pot fi eliminate fără să atingă `salon_reviews`.

## Protecție retroactivă

Fără rând de setări, automatul este oprit. Chiar după activare, workerul ignoră solicitările al căror moment de trimitere este mai vechi de 36 de ore.
