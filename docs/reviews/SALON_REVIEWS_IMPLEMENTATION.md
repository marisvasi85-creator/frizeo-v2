# Implementare recenzii salon

Branch: `feature/salon-reviews-complete`, pornit din `origin/staging`.
Nu s-a modificat `main` și nu s-a rulat nicio migrare pe producție.

## Token

- `bookings.review_token` este generat la cerere, 32 de octeți `base64url`.
- Linkurile noi folosesc doar acest token.
- Linkurile vechi cu `cancel_token` rămân valide pentru formular, 90 de zile după ora de final.
- Tokenul de recenzie nu anulează și nu reprogramează.

## Eligibilitate

Centralizată în `canClientLeaveReview`:

- `confirmed` sau `completed`, după ora de final în `Europe/Bucharest`, cel mult 90 de zile;
- `cancelled`, `pending` (inclusiv hold expirat), `no_show` și orice alt status: nu;
- o singură recenzie per programare, inclusiv la conflict `23505`.

Programarea manuală și cea online sunt același rând din `bookings`. Reprogramarea schimbă data aceleiași programări, deci eligibilitatea se recalculează.

## Solicitări

Tabel `salon_review_invites`, un rând per programare.

- Automat: cron `GET /api/cron/salon-review-invites`, doar dacă salonul a pornit opțiunea. Interval 30, 60, 120 sau 1440 de minute. Nu se trimit vizite al căror moment de trimitere este mai vechi de 36 de ore.
- Manual, din programările trecute confirmate sau completed: email, copiere link, WhatsApp `wa.me`. WhatsApp și copierea nu sunt marcate ca livrate.
- Public: butonul „Lasă o recenzie” cere emailul programării și răspunde mereu la fel. Se trimite un singur link, pentru cea mai recentă programare eligibilă.
- Pe staging și preview emailul nu pleacă decât dacă `STAGING_BACKGROUND_JOBS_ENABLED=true`. Cronul este oprit de același mecanism ca celelalte joburi.
- Cooldown email: 12 ore. Maxim 5 încercări. Revendicare cu `claim_token` ca să nu plece două emailuri deodată.

## Afișare

- Media folosește toate recenziile publice eligibile, nu doar cele de pe ecran.
- Lista publică încarcă câte 10, cu „Vezi mai multe recenzii”.
- Numele afișat este prenumele și inițiala. Valoarea salvată nu se rescrie.
- Fără recenzii nu se afișează 5.0.
- Pe pagina frizerului scorul rămâne al salonului.
- Directorul `/frizerii` arată scorul doar când există recenzii eligibile.
- JSON-LD păstrează `aggregateRating` doar când există recenzii. Afișarea stelelor în Google nu este garantată.

## Administrare

`/admin/reviews` păstrează răspunsul și raportarea și adaugă filtre, distribuția notelor, solicitările și setările.
Evenimentele `reply_saved`, `reply_cleared`, `reported`, `hidden`, `reactivated` se scriu în `salon_review_events`.
Salonul tot nu poate schimba nota sau șterge recenzia.

## Setări implicite

Lipsă rând în `salon_review_settings` înseamnă, pentru saloanele vechi și pentru cele noi:

- solicitări automate oprite;
- interval 30 de minute, folosit doar după activare;
- buton public pornit;
- email către owner și manager la recenzie nouă pornit.

Activarea automată nu trimite istoricul.

## Ce nu s-a schimbat

Confirmarea, reminderul, anularea, reprogramarea, SMS-ul și testimonialele Frizeo rămân pe fluxul lor. Nu s-a adăugat SMS pentru recenzii.
