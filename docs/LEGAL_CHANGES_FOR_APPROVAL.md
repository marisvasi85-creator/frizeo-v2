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
2. Propunerile comerciale Frizeo 3.0 urmează structura Phase 6 din PR 154, citită fără modificarea acelui branch: Free și Pro, Pro 69 lei pentru primul frizer și 39 lei pentru fiecare frizer suplimentar. PR 162 validează plățile și nu schimbă această structură de ofertă.
3. Business 329 lei, Pro 79 lei și Pro+ 199 lei nu fac parte din structura Phase 6 și nu se scriu în textele Frizeo 3.0.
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
2. Catalogul propus pentru Frizeo 3.0 este structura Phase 6: Free 0 lei până la 5 frizeri; Pro 69 lei cu primul frizer inclus și 39 lei pentru fiecare frizer suplimentar. Pro+ și Business nu se publică în această structură.
3. SMS pe oferta nouă numai ca achiziție separată, în pachete. Beneficiile abonaților existenți se descriu separat.
4. Marketing AI se descrie pe credite, după structura Phase 6, nu ca „inclus” și „Coming Soon” în același timp.
5. Dacă plățile client rămân oprite, nicio pagină nu promite avans, plată online sau rambursare. Dacă se activează, este nevoie de politică publică versionată, acceptată înainte de plată, și de actualizarea termenilor, confidențialității și cookies.
6. `/dpa` de pe staging poate fi punct de plecare numai după ce textul este redus la integrările care vor fi live și după validare juridică.

## Ce nu se face în acest pas

- Nu se publică text juridic nou.
- Nu se schimbă data documentelor live.
- Nu se declară conformitatea cu GDPR sau cu Legea 506/2004.
- Nu se activează servicii comerciale.
- Nu se modifică PR 154, PR 155 sau PR 162.

## Texte complete propuse, nepublicate

Textele de mai jos sunt forma completă pentru analiză. Nu sunt publicate. Data documentelor live rămâne 15 septembrie 2026 până la aprobare și validare juridică.

Documentul este împărțit în două: textele pentru producția actuală și textele pentru Frizeo 3.0. Cele două seturi nu se amestecă.

Operatorul propus rămâne Electricsmart.Co SRL, CUI 47684690, J02/287/2023, România, Arad, Socodor, nr. 77, reprezentată de Maris Toader. Contact: info@frizeo.ro, telefon 0753 332 181.

## Partea I. Texte juridice pentru producția actuală

Aceste texte descriu produsul deja live. Nu activează Frizeo 3.0 și nu schimbă catalogul de pe `www.frizeo.ro`.

### A. Pagină nouă `/data-deletion`

Titlu: Ștergerea contului și a datelor

Frizeo permite titularului unui cont să ceară ștergerea contului din aplicație.

1. Cererea se face din cont, din secțiunea Cont.
2. După cerere urmează 7 zile de grație. În aceste zile contul rămâne funcțional, iar programările publice nu se blochează doar pentru că există o cerere în așteptare.
3. Cererea poate fi anulată în perioada de grație.
4. La finalizare, Frizeo revocă accesul Google Calendar al acelui utilizator și șterge tokenurile păstrate de Frizeo. Evenimentele deja create în Google Calendar nu sunt șterse de Frizeo.
5. Programările viitoare active ale frizerului care pleacă sunt anulate. Clienții sunt anunțați prin notificările tranzacționale existente. Programările nu se șterg din baza de date.
6. Profilul frizerului este anonimizat și dezactivat. Contul de autentificare este șters.
7. Dacă utilizatorul este owner și salonul mai are membri, finalizarea așteaptă transferul ownership-ului. Frizeo nu promovează automat un alt membru.
8. Dacă utilizatorul este ultimul membru, salonul rămâne în evidență, nu mai este listat public și nu mai primește programări noi. Facturile și evidențele de plată rămân.
9. Clientul unui salon cere ștergerea datelor mai întâi salonului, pentru că salonul este operatorul acelor date. Dacă cererea ajunge la Frizeo, Frizeo o transmite salonului și îl ajută cu datele pe care le deține.
10. Documentele fiscale se păstrează cât cer obligațiile legale. Ștergerea contului nu șterge facturile.

Pentru cereri: info@frizeo.ro. Autoritatea de supraveghere: https://www.dataprotection.ro/.

Linkuri propuse: footer, `/privacy` și pagina Cont.

### B. Înlocuiri propuse în `/privacy`, pentru producția actuală

Înlocuire pentru secțiunea de roluri:

Saloanele care folosesc Frizeo sunt operatori pentru datele clienților care se programează și pentru personalul pe care îl invită. Pentru aceste date, Electricsmart.Co SRL acționează ca persoană împuternicită. Electricsmart.Co SRL este operator pentru contul de abonament, pentru facturile emise către salon, pentru jurnalele de securitate ale platformei și pentru cookie-urile site-ului, după alegerea din banner. Acordul de prelucrare se publică numai după validare. Până atunci, această politică nu prezintă acordul ca fiind deja publicat.

Înlocuire pentru perioada de stocare:

Datele sunt păstrate numai atât timp cât este necesar.
- cont activ: pe durata folosirii serviciului;
- programări: rămân în evidența salonului cât timp salonul folosește Frizeo. Ele nu se șterg automat după un număr de luni și nu se șterg când pleacă un singur utilizator. Ștergerea sau returnarea se cere de salon;
- documente fiscale: conform obligațiilor legale;
- cont șters: după cerere și cele 7 zile de grație, datele contului sunt șterse sau anonimizate după procedura de pe `/data-deletion`. Facturile rămân. Programările nu se șterg hard.

Fraza actuală „cont șters: date șterse sau anonimizate în maximum 90 de zile” se scoate, pentru că nu descrie procedura reală.

Adaos la drepturi:

Ștergerea contului Frizeo se cere din aplicație sau la info@frizeo.ro. Detaliile sunt pe `/data-deletion`.

Stripe rămâne descris numai pentru abonamentul plătit către Frizeo. Nu se adaugă plată client, avans, Stripe Connect sau WhatsApp Cloud API ca servicii disponibile.

### C. Banner cookies propus

Text:

Folosim cookie-uri esențiale pentru autentificare și pentru funcționarea contului. Cookie-urile de analiză și marketing — Meta Pixel, TikTok Pixel, Google Analytics și Microsoft Clarity — pornesc numai dacă apeși Accept. Poți refuza cu Doar esențiale. Site-ul funcționează și fără ele. Poți schimba alegerea oricând din Preferințe cookies. Detalii: Politica cookies.

Butoane, la același nivel:
- Doar esențiale
- Accept

Nu se folosesc căsuțe prebifate. Refuzul rămâne pe primul nivel al bannerului. Preferințele detaliate nu înlocuiesc acest refuz.

Acest text este o propunere. Nu este o declarație de conformitate cu Legea 506/2004.

### D. Completare propusă pentru `/cookies`

Adaos la secțiunea 4:

Alegerea din banner se poate retrage. Butonul Preferințe cookies redeschide bannerul. Poți alege din nou Accept sau Doar esențiale. Retragerea oprește cookie-urile neesențiale pentru vizitele următoare.

Restul paginii rămâne pe furnizorii deja descriși: sesiune Supabase, tenant_id, Meta Pixel, TikTok Pixel, Google Analytics 4, Microsoft Clarity, Google OAuth și Stripe Checkout pentru abonament.

### E. Acord de prelucrare propus pentru producție

Versiune propusă: dpa-productie-2026-12-29
Stare: draft pentru aprobare. Nu se publică.

Acest acord este contractul dintre Electricsmart.Co SRL și salonul care îl acceptă electronic. El urmărește art. 28 din Regulamentul (UE) 2016/679. Nu este textul oficial al clauzelor standard.

Legea aplicabilă este legea română. Acceptarea nu adaugă nicio taxă la abonament.

1. Părțile

Persoana împuternicită este Electricsmart.Co SRL, CUI 47684690, J02/287/2023, România, Arad, Socodor, nr. 77, reprezentată de Maris Toader. Contact: info@frizeo.ro, telefon 0753 332 181.

Operatorul este salonul identificat la acceptare prin denumirea juridică, CUI sau codul de înregistrare, adresă și numele reprezentantului.

2. Roluri

Pentru datele clienților care se programează și pentru personalul invitat, salonul este operator, iar Electricsmart.Co SRL este persoană împuternicită.

Electricsmart.Co SRL este operator independent pentru contul de abonament, facturile către salon, jurnalele de securitate și cookie-urile de analiză de pe site, după acceptarea din banner. Politica de confidențialitate descrie aceste prelucrări. Ea nu înlocuiește acest acord.

3. Obiect, durată, natură și scop

Frizeo găzduiește programările, notificările și conturile de personal. Natura prelucrării este stocarea, afișarea, trimiterea de email sau SMS și, numai dacă salonul pornește funcția, sincronizarea Google Calendar.

Durata este durata folosirii Frizeo de către salon. La încetare se aplică secțiunea 13.

4. Persoane și date

Clienți: nume, telefon, email dacă este dat, serviciu, dată, oră și jetonul de anulare sau reprogramare.
Personal: nume, email, telefon, rol și program.
Frizeo nu păstrează numărul complet al cardului. Nu cere date din art. 9 GDPR.

5. Instrucțiuni

Instrucțiunea salonului este folosirea funcțiilor din cont: programare, calendar, notificări și Google Calendar, dacă este conectat. Frizeo prelucrează datele clienților numai pentru aceste scopuri.

6. Confidențialitate

Accesul este limitat la rolul din cont și la operarea serviciului.

7. Securitate

Traficul folosește HTTPS. Parolele sunt păstrate ca hash. Accesul în cont este separat pe rol. Datele unui salon nu sunt disponibile altui salon prin cont.

8. Subîmputerniciți

Salonul dă o autorizare generală pentru:
- Supabase, pentru baza de date, autentificare și fișiere;
- Vercel, pentru aplicația web;
- furnizorul de email configurat pentru notificări;
- furnizorul de SMS, când salonul folosește SMS;
- Google, când salonul conectează Calendar;
- OpenAI și/sau Google Gemini, când salonul folosește Assistant sau Marketing AI.

Frizeo anunță salonul cu cel puțin 30 de zile înainte de a adăuga sau înlocui un subîmputernicit care primește date ale clienților sau ale personalului. Salonul poate obiecta în acest termen.

Stripe, pentru abonamentul plătit către Frizeo, și cookie-urile de analiză rămân prelucrări ale Electricsmart.Co SRL ca operator independent.

Acest draft nu include Meta, TikTok sau Google Business Profile ca integrări de publicare ale salonului, pentru că acestea nu sunt oferta curentă de producție.

9. Transferuri

Unii furnizori pot prelucra date în afara Spațiului Economic European. Frizeo folosește mecanismul publicat de furnizor: decizie de adecvare, EU–US Data Privacy Framework sau clauze contractuale standard.

10. Drepturile persoanelor

Pentru datele clienților, salonul răspunde persoanei. Frizeo transmite salonului cererea pe care o primește. Exportul, rectificarea și ștergerea datelor prelucrate pentru salon se cer la info@frizeo.ro.

11. Incidente

Dacă Frizeo află de o încălcare care privește datele prelucrate pentru salon, anunță salonul fără întârziere nejustificată.

12. Audit

La o cerere scrisă rezonabilă, Frizeo arată măsurile de securitate și răspunde la întrebările despre prelucrarea făcută pentru salon.

13. Încetare, returnare și ștergere

La încetarea contului sau la cererea salonului, Frizeo, după alegerea salonului, exportă și returnează datele clienților și ale personalului ori le șterge, și confirmă în scris.

Facturile Frizeo se păstrează cel puțin 5 ani de la 1 iulie a anului următor încheierii exercițiului, conform art. 25 din Legea contabilității nr. 82/1991, modificată prin Legea nr. 36/2023.

Programările nu sunt șterse automat după un număr de luni și nu sunt șterse când pleacă un singur utilizator.

14. Acceptarea

Reprezentantul salonului acceptă versiunea din cont. Se păstrează salonul, utilizatorul, datele juridice, versiunea, hash-ul textului, data și ora.

15. Legea

Acordul este guvernat de legea română. Dacă Termenii contrazic acest acord în privința datelor prelucrate pentru salon, se aplică acest acord.

### F. Termeni de producție, până la schimbarea catalogului

Secțiunea 4 din `/terms` rămâne pe oferta pe care producția o vinde acum:
- Free: 0 lei, 1 frizer, 80 programări / lună, fără SMS;
- Pro: 79 lei, 1 frizer, programări nelimitate, SMS reminder inclus;
- Pro+: 199 lei, până la 3 frizeri, programări nelimitate, SMS reminder inclus;
- Custom: la cerere;
- trial 30 de zile;
- „Fără credite. Fără reîncărcări.”

Nu se rescrie această secțiune pe catalogul Frizeo 3.0 cât timp `/pricing` de producție încă vinde trialul și cele 80 de programări.

## Partea II. Texte juridice pentru Frizeo 3.0

Aceste texte se folosesc numai în același release cu oferta Phase 6. Nu se publică pe producția actuală.

### G. Termeni propuși pentru lansarea Frizeo 3.0

Înlocuire completă pentru secțiunea 4:

4. Planuri și prețuri

La data actualizării sunt disponibile:
- Free: 0 lei / lună, până la 5 frizeri, programări nelimitate;
- Pro: 69 lei / lună pentru primul frizer, plus 39 lei / lună pentru fiecare frizer suplimentar.

Programările sunt gratuite și nelimitate.

Conturile noi încep pe Free. Nu există trial automat de 30 de zile.

SMS nu este inclus în abonament. SMS se cumpără separat, în pachete: 100 SMS pentru 35 lei, 250 pentru 79 lei, 500 pentru 149 lei, 1000 pentru 289 lei. Abonații care au deja SMS inclus pe oferta veche își păstrează beneficiul legacy, descris separat în cont.

Marketing AI se folosește pe credite. Pro include 100 de generări lunar și 50 pentru fiecare loc suplimentar. Un credit generează trei variante. Pachetele suplimentare sunt 50 de credite pentru 9 lei, 150 pentru 19 lei, 500 pentru 49 lei și 1000 pentru 89 lei.

WhatsApp nu este disponibil pentru achiziție.

Plata abonamentului rămâne prin Stripe Checkout. Anularea abonamentului rămâne separată de anularea unei programări a clientului.

Cât timp plățile client sunt oprite, termenii nu promit avans, plată online a clientului sau rambursare. Dacă avansurile se activează, ele cer conectarea salonului la Stripe și o politică publică acceptată înainte de plată.

### H. Acord de prelucrare pentru Frizeo 3.0

Se pornește de la acordul din Partea I, cu aceste diferențe:
- SMS este subîmputernicit numai când salonul cumpără și folosește SMS;
- Stripe poate prelucra și plata pachetelor de credite, nu doar abonamentul;
- dacă avansurile client rămân oprite, acordul nu descrie Stripe Connect ca serviciu disponibil;
- WhatsApp Cloud API nu se adaugă ca serviciu disponibil.

## Partea III. Texte comerciale pentru Frizeo 3.0

Sursa este structura Phase 6 din PR 154. PR 162 nu schimbă prețurile sau planurile. PR 154 și PR 162 nu au fost modificate. Textele rămân nepublicate.

Homepage:
- Description: Programări online gratuite și nelimitate pentru frizerii. Compară Free și Pro.
- Titlu: Programări online gratuite și nelimitate.
- Puncte: Programări online 24/7; SMS cu credite separate; Plan Free; Programări nelimitate.
- CTA: Începe gratuit.

`/pricing`:
- Titlu: Free și Pro.
- Text: Plătești doar pentru instrumentele premium de care afacerea ta are nevoie.
- Free: 0 lei, până la 5 frizeri, programări nelimitate.
- Pro: 69 lei / lună, primul frizer inclus, apoi 39 lei / frizer.
- Pachete SMS: 100 / 35 lei, 250 / 79 lei, 500 / 149 lei, 1000 / 289 lei.
- Pachete Marketing AI: 50 / 9 lei, 150 / 19 lei, 500 / 49 lei, 1000 / 89 lei.
- WhatsApp nu este disponibil pentru achiziție.
- Avansurile online, dacă se activează, cer conectarea salonului la Stripe și se procesează separat de abonament.

`/programari-online-frizerie`:
- Lead: Clienții aleg singuri serviciul, ziua și ora. Tu vezi totul în calendar.
- Prețuri: Free 0 lei până la 5 frizeri; Pro 69 lei plus 39 lei pe frizer suplimentar. Programări nelimitate. Fără trial de 30 de zile. Fără limita de 80 de programări.
- SMS numai din credite cumpărate.

`/marketing-ai`:
- Description: Generează trei variante de postare pentru salon cu un credit Marketing AI.
- Free: credite cumpărate sau promoționale.
- Pro: 100 de generări lunar și 50 pentru fiecare loc suplimentar.
- Trei variante pentru un credit. Șabloanele locale nu consumă credite.
- Creditele incluse expiră la finalul perioadei facturate.
- Nu se leagă Marketing AI de un produs WhatsApp.

FAQ:
- Cât costă Frizeo? Free: 0 lei/lună, până la 5 frizeri, programări nelimitate. Pro: 69 lei/lună, primul frizer inclus, apoi 39 lei/frizer.
- Trial: Conturile noi pornesc pe Free, fără trial automat. Dacă oferta este activă, saloanele eligibile pot revendica Welcome Pack după o vizită online finalizată.
- SMS: Email inclus. SMS se cumpără separat.
- Invitații: Frizerii activi și invitațiile în așteptare folosesc locurile salonului.
- Marketing AI: pe credite, trei variante pentru un credit. Nu publică singur pe rețele.
- Pe PR 154, răspunsul FAQ despre Marketing AI încă descrie limite zilnice. Textul propus urmează regula de credite din pagina `/marketing-ai` și din `lib/billing/commercial.ts`.

`/contact`:
- Pentru Pro cu mai mulți frizeri, prețul urmează 69 lei plus 39 lei pe frizer suplimentar.
- Nu se mai folosește „Upgrade Pro / Pro+ sau plan personalizat (4+ frizeri).”

JSON-LD:
- Ofertele se generează din Free și Pro, cu 69 lei și 39 lei.
- Nu se publică Pro 79, Pro+ 199 sau Business 329 în textele Frizeo 3.0.

Welcome Pack din Phase 6 include credite WhatsApp în draft. Textul public omite WhatsApp până există disponibilitate comercială.

## Ce rămâne nepublicat după această prezentare

- textele juridice pentru producția actuală
- textele juridice pentru Frizeo 3.0
- textele comerciale Frizeo 3.0

Publicarea cere aprobarea finală a proprietarului și validarea unui jurist.
