# Raport de teste — recenzii salon

Data rulării: 9 decembrie 2026.

## Unitare

Comandă:

`node --experimental-strip-types --import ./tests/register-ts-paths.mjs --test tests/salon-reviews.test.mjs tests/salon-review-invites.test.mjs`

Rezultat: 18 teste, 18 trecute, 0 eșuate.

Acoperă media publică, izolarea între saloane, anularea, ora de final în București, no-show, pending expirat, link expirat, ora de vară din 29 martie 2026, fereastra de 36 de ore pentru emailul automat, cooldown, numele public, conversia, escaparea HTML, faptul că WhatsApp nu este marcat trimis și că emailul de confirmare nu a primit link de recenzie.

Nu s-a rulat un browser end-to-end și nu s-a trimis email real.

## Tipuri și lint

- `npx tsc --noEmit --pretty false --incremental false` — exit 0.
- `npx eslint` pe fișierele de recenzii atinse — exit 0, după corectarea `Date.now` din render și a linkurilor interne.

## Suite completă și build

- `npm test` — exit 0. 456 teste trecute, 0 eșuate.
- `npx tsc --noEmit` — exit 0.
- `npm run build` — exit 0, cu variabile de mediu de umplutură, fără chei reale. Rutele noi apar în build: `/api/reviews/invite`, `/api/reviews/public`, `/api/reviews/request`, `/api/cron/salon-review-invites`, `/review/[token]`.
- Nu s-a rulat un test în browser și nu s-a trimis email către un client.
