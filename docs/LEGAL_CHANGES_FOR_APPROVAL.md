# Modificări legale propuse pentru aprobare

**Data:** 29 decembrie 2026  
**Bază:** `main` `89b1344`, paginile publice de pe `https://www.frizeo.ro`  
**Stare:** propunere. Nu este text publicat. Nu este o declarație de conformitate juridică.  
**Următorul pas:** aprobarea proprietarului și validarea unui jurist înainte de orice publicare.

Acest document nu schimbă `/terms`, `/privacy`, `/cookies` sau catalogul. Textele live rămân cele de pe producție până la aprobare.

WhatsApp nu este serviciu comercial. Plățile client, avansul și Stripe Connect nu sunt active pe producție și nu trebuie prezentate ca disponibile.

## Surse oficiale consultate

- Regulamentul (UE) 2016/679, textul în limba română pe EUR-Lex, CELEX 32016R0679. Articolul 13 cere, la colectare, identitatea operatorului, scopurile, temeiul, destinatarii, perioada de stocare, drepturile și dreptul de plângere. Dreptul la ștergere este descris în regulament. Rolul de persoană împuternicită cere un acord cu operatorul.
- ANSPDCP, `https://www.dataprotection.ro/`, autoritatea de supraveghere indicată deja în politica de confidențialitate.
- Legea nr. 506/2004, forma de pe Portalul Legislativ `https://legislatie.just.ro/Public/DetaliiDocument/56973`. Articolul 4 alin. (5) permite stocarea în echipamentul terminal numai după acord și după o informare clară, inclusiv despre scop și retragere. Forma consultată arată modificarea din Legea nr. 219 din 19 noiembrie 2026, în vigoare de la 22 noiembrie 2026: informarea trebuie să menționeze retragerea acordului; un banner care oferă acceptarea integrală trebuie să ofere, la același nivel, și refuzul, la fel de accesibil; configurarea detaliată nu înlocuiește refuzul de prim nivel; sunt interzise căsuțele prebifate. Nota de pe aceeași pagină spune că obligația de conformare este de 120 de zile de la intrarea în vigoare.

Aceste surse justifică lista de modificări. Ele nu înlocuiesc validarea juridică.

## Ce este publicat acum pe producție

| Pagină | Stare la 29 decembrie 2026 |
|---|---|
| `/pricing` | Trial 30 de zile, Free 1 frizer și 80 de programări, SMS inclus pe Pro / Pro+ / trial, Marketing AI inclus pe toate planurile. |
| `/terms` | Aceleași planuri, trial 30 de zile, „Fără credite. Fără reîncărcări.” Ultima actualizare: 15 septembrie 2026. |
| `/privacy` | Descrie Stripe doar pentru abonament. Spune că datele unui cont șters sunt șterse sau anonimizate în maximum 90 de zile. Ultima actualizare: 15 septembrie 2026. |
| `/cookies` | Banner cu Accept și Doar esențiale. Ultima actualizare: 15 septembrie 2026. |
| `/google-calendar-data` | Răspunde. |
| `/data-deletion` | 404. |
| `/dpa` | 404. |
| Footer | Confidențialitate, termeni, Google Calendar, cookies. Fără ștergere de cont și fără acord de prelucrare. |

Producția are deja fluxul de ștergere a contului: cerere, 7 zile de grație, anulare, finalizare. Documentația internă `docs/ACCOUNT_DELETION.md` spune că facturile rămân, programările nu se șterg hard, iar salonul se închide fără `deleteTenant`. Textul public de 90 de zile nu descrie această procedură.

Staging are `/dpa` și un acord versionat `dpa-2026-11-15`. Acel acord spune că programările nu se șterg automat după un număr de luni. Asta contrazice fraza de 90 de zile din politica de pe producție. Acordul de pe staging nu se copiază pe producție înainte de validare, pentru că descrie și integrări Meta, TikTok și Google Business care nu sunt oferta curentă de producție.

## Contradicții de rezolvat înainte de publicare

1. Oferta publică de producție este încă oferta veche. Catalogul Frizeo 3.0 aprobat în `DECISIONS_LOG.md` nu este publicat pe `www.frizeo.ro`. Nu se amestecă cele două oferte.
2. Draftul PR 154 propune Pro 69 lei și 39 lei pe loc suplimentar. Aceste cifre nu sunt catalog aprobat și nu se scriu în termeni.
3. Business 329 lei rămâne propunere. Nu se trece în documentele de producție.
4. SMS apare ca inclus pe producție. Pe oferta nouă, D-006 îl tratează ca achiziție separată, cu beneficiile legacy păstrate separat.
5. Marketing AI este prezentat pe producție ca inclus. D-010 îl pune în suita premium. Textul public trebuie să urmeze regula reală a mediului de lansare.
6. Politica de confidențialitate spune că Frizeo este persoană împuternicită pentru datele clienților salonului, dar producția nu publică acordul de prelucrare.
7. Ștergerea contului există în produs și lipsește ca pagină publică.
8. Nu există politică publică de anulare a programării, avans și rambursare. Cât timp plățile client rămân oprite, marketingul nu trebuie să le promită.
9. `/privacy` de pe producție nu descrie o perioadă de stocare aliniată cu procedura reală de ștergere.
10. Bannerul de pe producție are Accept și Doar esențiale. Trebuie reverificat, după validare juridică, dacă textul, retragerea din Preferințe cookies și vizibilitatea refuzului acoperă forma actuală a articolului 4 din Legea 506/2004. Această verificare nu este o declarație de conformitate.

## Modificări propuse, fără publicare

### Pentru versiunea actuală de producție

Acestea descriu produsul deja live. Nu activează Frizeo 3.0.

1. Pagină publică de ștergere a contului și a datelor, legată din footer și din `/privacy`. Textul trebuie să spună: cererea se face din cont, există 7 zile de grație, cererea se poate anula, finalizarea anonimizează sau închide accesul, programările nu se șterg hard, facturile rămân, iar clientul unui salon cere ștergerea mai întâi salonului. Termenul public se aliniază cu procedura reală. Fraza actuală de maximum 90 de zile se păstrează numai dacă juristul confirmă că descrie corect ce se întâmplă.
2. Informare publică despre roluri: salonul este operator pentru datele clienților care se programează; Frizeo este persoană împuternicită pentru acele date și operator pentru contul de abonament, facturi și cookie-urile site-ului. Acordul de prelucrare se publică numai după validare. Până atunci, `/privacy` nu trebuie să lase impresia că acordul este deja publicat.
3. `/privacy` și `/cookies` rămân pe furnizorii folosiți efectiv de producție. Nu se adaugă Stripe Connect, avans sau WhatsApp Cloud API ca servicii disponibile.
4. Termenii de producție rămân pe oferta pe care producția o vinde acum, până la o lansare care schimbă catalogul în același release. Nu se rescriu termenii pe D-004 cât timp `/pricing` încă vinde trialul și cele 80 de programări.
5. Comunicările comerciale rămân pe consimțământul deja cerut pentru cookie-urile de marketing. Nu se pornește un canal nou de notificări comerciale.

### Pentru lansarea Frizeo 3.0

Acestea se fac numai după înghețarea catalogului și după validare juridică, în același release cu paginile comerciale.

1. O singură ofertă pe `/`, `/pricing`, `/faq`, `/programari-online-frizerie`, `/contact`, `/marketing-ai`, JSON-LD și `/terms`.
2. Până la o decizie nouă, catalogul de referință rămâne D-004: Free 0 lei până la 5 frizeri, Pro 79 lei pentru 1 frizer, Pro+ 199 lei până la 3 frizeri, Custom peste 5. Business 329 și prețurile 69/39 nu se publică.
3. SMS pe oferta nouă numai ca achiziție separată. Beneficiile abonaților existenți se descriu separat.
4. Marketing AI se descrie după regula reală de acces, nu ca „inclus” și „Coming Soon” în același timp.
5. Dacă plățile client rămân oprite, nicio pagină nu promite avans, plată online sau rambursare. Dacă se activează, este nevoie de politică publică versionată, acceptată înainte de plată, și de actualizarea termenilor, confidențialității și cookies.
6. `/dpa` de pe staging poate fi punct de plecare numai după ce textul este redus la integrările care vor fi live și după validare juridică.

## Ce nu se face în acest pas

- Nu se publică text juridic nou.
- Nu se schimbă data documentelor live.
- Nu se declară conformitatea cu GDPR sau cu Legea 506/2004.
- Nu se activează servicii comerciale.
- Nu se modifică PR 154, PR 155 sau PR 162.
