# Texte comerciale de actualizat după Phase 6

**Data:** 27 decembrie 2026  
**Bază:** `staging` după PR 158  
**Phase 6 consultat exclusiv read-only:** draft PR 154, `codex/phase6-commercial` `82a2e10`

Acest document nu publică o ofertă nouă. Nu modifică fișierele din PR 154. Prețurile, limitele și creditele de mai jos sunt fie decizii deja aprobate, fie valori citite din draft. O valoare din draft nu este ofertă publică.

WhatsApp rămâne indisponibil comercial. Un credit sau un pachet WhatsApp din draft nu se promovează.

## Ce este aprobat acum

Din `DECISIONS_LOG.md`:

- D-001: programări, marketplace și reputație gratuite și nelimitate.
- D-004: Free 0 lei / până la 5 frizeri; Pro 79 lei / 1 frizer; Pro+ 199 lei / până la 3 frizeri; Custom peste 5 frizeri.
- D-006: SMS doar prin achiziție suplimentară pe oferta nouă. Beneficiile legacy rămân separate.
- D-010: Marketing AI face parte din suita premium.
- P-001 Business 329 lei este propunere, nu catalog aprobat.

Staging `/pricing` urmează azi D-004, plus Business provizoriu. Restul paginilor publice încă amestecă trialul, SMS-ul inclus și limita de 80 de programări.

## Ce schimbă draftul PR 154, fără a fi integrat

Citit din diff-ul branch-ului, nu din staging:

- Homepage, pe `phase1Enabled()`: „Programări online gratuite și nelimitate.”, „SMS cu credite separate”, CTA „Începe gratuit”.
- `/pricing`, pe `phase1Enabled()`: pagină nouă „Free și Pro”, cu `ProEstimate` și pachete de test. WhatsApp este exclus din achiziție. Textul spune că avansurile online cer conectarea salonului la Stripe.
- `getPricingOffer()` păstrează doar Free și Pro. Pro folosește `commercial.base` și `commercial.extra`.
- În `lib/billing/commercial.ts` din draft: `base: 69`, `extra: 39`, Free până la 5 locuri. Aceste cifre nu înlocuiesc D-004 până la o decizie nouă.
- Marketing AI, pe `phase1Enabled()`: credite, nu limitele zilnice vechi. Draftul scrie `marketing_ai: [100, 50]`.
- FAQ trial: „Conturile noi pornesc pe Free, fără trial automat.” Welcome Pack este menționat doar dacă oferta este activă.
- Draftul `welcome` include `whatsapp: 20`. WhatsApp nu se publică.

PR 154 nu actualizează `/programari-online-frizerie`, `/contact`, `/terms`, `/privacy`, `/cookies`, JSON-LD sau `lib/legal/company.ts`.

## Fișiere pe care această remediere nu le atinge

PR 154 modifică deja:

- `app/(marketing)/page.tsx`
- `app/(marketing)/pricing/page.tsx`
- `app/(marketing)/marketing-ai/page.tsx`
- `lib/site/faqContent.ts`
- `lib/billing/pricingOffer.ts`

Orice rescriere a acestor fișiere acum ar intra în conflict cu draftul. Textele lor se actualizează după ce Phase 6 este aprobat și integrat, sau printr-o decizie separată care păstrează D-004.

## Propuneri, fără publicare

Regula comună: o singură sursă de ofertă. Până la aprobarea Phase 6, sursa rămâne D-004. După integrare, sursa este catalogul aprobat atunci, nu un amestec 79/199 cu 69/39.

### Homepage

De înlocuit, după decizia de catalog: „SMS Reminder inclus”, „Începe gratuit 30 zile”, „Trial gratuit 30 zile”, „Fără costuri suplimentare”, „Marketing AI (Coming Soon)”, cardurile Free / Pro / Pro+ dacă nu mai sunt catalogul aprobat.

Propunere de direcție, fără cifre noi: programări gratuite și nelimitate; SMS numai dacă este cumpărat separat; Marketing AI descris după regula reală de acces. Dacă Phase 6 rămâne draft, nu folosi textele din PR 154 pe staging.

### Pagina pentru frizeri

`/programari-online-frizerie` nu este în PR 154. Încă spune trial 30 de zile, SMS pe Pro / Pro+ / trial și 80 de programări pe Free.

Propunere: același catalog și aceeași regulă SMS ca `/pricing`. Scoate trialul și limita de 80 de programări pentru oferta nouă. Nu publica textul până când catalogul de lansare este înghețat.

### Pricing

Staging arată D-004 și Business provizoriu. PR 154 înlocuiește pagina cu Free și Pro și cu cifrele din draft.

Propunere: nu schimba `/pricing` în această remediere. După Phase 6, pagina publică trebuie să arate numai planurile aprobate, fără „provizoriu”, și fără pachete WhatsApp. Fair Use trebuie să trimită la textul SMS actualizat, nu la „SMS inclus”.

### Marketing AI

Pagina actuală spune că este inclus în Free, Pro și Pro+, cu trial. Homepage-ul spune Coming Soon. D-010 îl pune în premium. PR 154 trece pe credite.

Propunere: o singură regulă de acces, aceeași pe homepage, `/marketing-ai`, FAQ și pricing. Nu spune „inclus” dacă accesul este premium, demo sau pe credite. Nu lega Marketing AI de WhatsApp.

### FAQ

`lib/site/faqContent.ts` este în PR 154, dar draftul schimbă doar răspunsul despre trial. Rămân de aliniat, după integrare:

- prețurile și locurile, inclusiv dacă Business mai există;
- Marketing AI „inclus în planuri” și „pe trial până la 50”;
- meta description care încă vorbește despre trial.

### Contact

`/contact` nu este în PR 154. Textul actual: „Upgrade Pro / Pro+ sau plan personalizat (4+ frizeri).”

Propunere: după catalogul aprobat, contactul numește aceleași planuri și același prag de locuri ca pricing. Nu rescrie acum, pentru că pragul depinde de D-004 sau de Phase 6.

### SEO și JSON-LD

`lib/site/jsonLd.ts`, `lib/site/metadata.ts` și description-ul homepage nu sunt actualizate de PR 154, cu excepția description-ului din `page.tsx`.

Propunere: ofertele JSON-LD se generează din aceeași sursă ca pricing. Description-ul nu mai spune „SMS Reminder inclus” sau „Trial 30 zile” pentru oferta nouă. Nu publica JSON-LD cu 69/39 cât timp D-004 rămâne decizia aprobată.

### Termeni și condiții

Nu publica un text juridic nou în această etapă. După validare juridică, termenii trebuie să:

- descrie planurile aprobate, nu trialul și cele 80 de programări, dacă acestea nu mai fac parte din oferta nouă;
- separe SMS-ul ofertei noi de beneficiile legacy;
- nu mai spună „Fără credite” dacă SMS-ul sau alte consumabile se cumpără;
- păstreze anularea abonamentului separat de anularea programării clientului.

Data documentului se schimbă numai după textul validat.

### Confidențialitate și cookies

Nu publica text juridic nou. După validare:

- Stripe pentru abonament rămâne descris;
- dacă plata clientului rămâne oprită în producție, documentele nu o prezintă ca disponibilă;
- dacă plata clientului se activează, privacy și cookies trebuie să descrie Stripe Connect, nu doar Checkout-ul de abonament.

Remedierea actuală schimbă doar afișarea: URL-urile lungi se pot citi pe mobil, iar bannerul nu mai acoperă formularele. Mecanismul de consimțământ rămâne.

### Anulare, avans și rambursare

`docs/marketplace/CANCELLATION_AND_REFUND_POLICY.md` este șablon, nu politică publică. Nu există pagină publică.

Propunere: nu activa plățile client în producție și nu publica politica până la validare juridică. Textul viitor trebuie să spună cine este comerciantul, ce se întâmplă la anulare, no-show și rambursare, și ce versiune acceptă clientul înainte de plată. Până atunci, marketingul nu promite avans sau rambursare.

## Conflicte și dependențe

- Integrarea PR 154 va rescrie homepage, pricing, Marketing AI, FAQ și `pricingOffer`. Copy-ul public trebuie refăcut după acel merge, nu înainte, pe aceleași fișiere.
- D-004 și draftul 69/39 nu pot apărea împreună.
- Welcome Pack din draft include WhatsApp. Orice text public trebuie să omită WhatsApp până există disponibilitate comercială.
- Termenii, privacy, cookies și politica de plată depind de validare juridică, nu de acest branch.
- Business 329 și contactul „4+ frizeri” rămân nealiniate până la decizia de catalog.
