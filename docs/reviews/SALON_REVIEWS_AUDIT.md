# Audit recenzii salon

Bază analizată: `origin/staging` la `b20d3b4` și `origin/main` la `90bf244`.
Codul de recenzii salon este același pe cele două ramuri, în afară de poziția din meniu.
Acest document descrie starea dinaintea completării de pe `feature/salon-reviews-complete`.
Nu acoperă testimonialele despre platforma Frizeo.

## Ce exista

| Funcție | Status înainte | Unde |
| --- | --- | --- |
| Formular `/review/[token]` | IMPLEMENTAT PARȚIAL | `app/review/[token]/page.tsx`, `ReviewForm.tsx` |
| Notă 1–5 și comentariu opțional | IMPLEMENTAT ȘI FUNCȚIONAL | `app/api/reviews/create/route.ts` |
| Recenzie după ora de final, fus București | IMPLEMENTAT ȘI FUNCȚIONAL | `lib/reviews/eligibility.ts` |
| Programare anulată exclusă | IMPLEMENTAT ȘI FUNCȚIONAL | `canClientLeaveReview` |
| O recenzie per programare | IMPLEMENTAT ȘI FUNCȚIONAL | index unic `salon_reviews_booking_id_uidx` |
| Publicare automată dacă e validă | IMPLEMENTAT ȘI FUNCȚIONAL | `approved: true` la insert |
| Răspuns owner/manager | IMPLEMENTAT ȘI FUNCȚIONAL | `lib/reviews/salonReviewModeration.ts` |
| Raportare abuz, fără ștergere | IMPLEMENTAT ȘI FUNCȚIONAL | `app/admin/reviews/actions.ts` |
| Ascundere doar de platform creator, doar după raportare | IMPLEMENTAT ȘI FUNCȚIONAL | `app/admin/review-reports/page.tsx` |
| Pagină publică salon și frizer, medie pe toate recenziile eligibile | IMPLEMENTAT ȘI FUNCȚIONAL | `getSalonReviewSummary`, listă implicită de 10 |
| Link pe pagina de confirmare, după final | IMPLEMENTAT PARȚIAL | `app/api/bookings/confirm-meta/route.ts` |
| Email automat după vizită | LIPSĂ | șabloanele de confirmare și reminder nu conțin link de recenzie |
| Solicitare manuală din programări | LIPSĂ | `bookingClientUrls` are doar anulare și reprogramare |
| Buton pe pagina publică | LIPSĂ | `app/booking/salon/[slug]/page.tsx` |
| Setări salon pentru recenzii | LIPSĂ | `app/admin/settings/page.tsx` |
| Token dedicat | LIPSĂ | formularul folosea `cancel_token` |
| Pending, no-show, expirare link | DEFECT | `canClientLeaveReview` accepta orice status în afară de `cancelled`, după ora de final |
| Nume public mascat | LIPSĂ | se afișa `author_name` integral |
| Nota nepreselectată | DEFECT UX | `useState(5)` în formular |
| Director `/frizerii` | LIPSĂ | cardurile nu aveau rating |
| Audit trail moderare | LIPSĂ | nu exista tabel de evenimente |

## Riscuri verificate

- Tokenul de anulare autoriza și recenzia. Un link de anulare deja trimis putea deschide formularul. Nu permitea invers, după separare, tokenul nou de recenzie să anuleze programarea.
- Izolarea între saloane era deja aplicată la citire (`tenantId`) și la răspuns/raportare (`.eq("tenant_id")`).
- Recenziile neaprobate și cele fără programare confirmată în salon nu intrau în medie.
- `main` și `staging` nu divergeau pe logica de recenzii salon. Staging are în plus meniul de integrări, fără efect asupra recenziilor.
- Nu exista trimitere retroactivă, pentru că nu exista email de recenzie.

## Reguli păstrate

Programările `confirmed` și `completed` rămân eligibile după ora de final, fără să cerem o bifă manuală „finalizat”. `no_show`, `pending` și `cancelled` nu sunt eligibile.
