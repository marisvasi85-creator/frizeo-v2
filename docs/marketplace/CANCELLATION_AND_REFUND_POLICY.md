# Frizeo 3.0 — Politică de anulare, reprogramare și rambursare

**Stare:** șablon conceptual, nu politică juridică finală
**Aplicabilitate:** pilotul Payments & Deposits și proiectarea politicii finale
**Avertisment:** necesită validare juridică, fiscală și comercială înainte de afișare sau utilizare

## 1. Principii

În Test Mode, versiunea `staging_full_v1` folosește rambursarea integrală la anulare sau plată prea târzie. Neprezentarea nu inițiază o taxare nouă. Ownerul poate cere rambursare integrală după marcarea neprezentării. Reprogramarea păstrează durata și serviciul inițial; schimbarea serviciului necesită anulare și un booking nou.

- politica aparține salonului și este prezentată clientului înainte de plată;
- Frizeo furnizează infrastructura și păstrează dovada versiunii acceptate;
- regulile nu se modifică retroactiv pentru o programare existentă;
- refundul tehnic nu este declarat final până la confirmarea Stripe;
- deciziile manuale sunt auditate;
- drepturile legale obligatorii prevalează asupra configurării salonului.

## 2. Configurare minimă a politicii

Salonul configurează:

- termenul de anulare gratuită, în ore înainte de programare;
- procentul/suma rambursabilă înainte de termen;
- procentul/suma reținută după termen;
- regula pentru no-show;
- regula pentru anulare de către salon;
- numărul și condițiile reprogramărilor;
- termenul maxim pentru solicitarea refundului;
- textul public și datele de contact pentru contestații.

Platforma oferă preseturi, dar salonul confirmă versiunea activă. Configurațiile incompatibile cu legea sau Stripe trebuie blocate.

## 3. Matrice conceptuală

| Eveniment | Rezultat implicit propus | Necesită decizie business/juridică |
|---|---|---|
| Client anulează înainte de termen | refund integral al sumei eligibile | fee-urile sunt incluse sau nu |
| Client anulează după termen | refund parțial sau fără refund | plafon și informare clară |
| Salon anulează | refund integral | compensație suplimentară |
| Reprogramare în termen | plata se transferă logic la noul booking | câte reprogramări |
| Reprogramare târzie | taxă/reținere conform politicii | tratamentul diferenței de preț |
| Client no-show | avans reținut conform acceptării | dovadă și contestație |
| Salon no-show/imposibilitate | refund integral | sancțiuni/compensații |
| Plată reușită după expirarea slotului | confirmare doar dacă slotul e liber; altfel refund | automat versus review |
| Plată duplicată | refund al duplicatului | identificare și SLA |
| Dispută/chargeback | stare `disputed`, fără dublu refund | responsabilitate și dovezi |

Aceasta este o propunere operațională, nu text contractual final.

## 4. Reprogramări

- reprogramarea păstrează legătura cu plata originală și auditul;
- nu se mută PaymentIntentul între tenanturi;
- dacă noul serviciu costă mai mult, se creează o plată suplimentară distinctă;
- dacă este mai ieftin, diferența urmează politica de refund;
- mutarea se confirmă atomic numai după rezervarea noului slot;
- bookingul vechi nu este anulat înainte ca noul slot să fie garantat;
- orice limită de reprogramare este snapshotuită în politica acceptată.

## 5. Refunduri

### Tipuri

- integral;
- parțial;
- automat pe regulă;
- manual aprobat de owner/manager autorizat;
- reversal tehnic pentru plată duplicată/late success conflict.

### Flux

1. se calculează eligibilitatea din politica snapshotuită;
2. serverul verifică suma deja rambursată și soldul disponibil pentru refund;
3. se creează o cerere locală idempotentă;
4. se inițiază refundul în contextul contului conectat;
5. starea rămâne pending până la evenimentul Stripe;
6. clientul este notificat cu suma și faptul că apariția în cont depinde de bancă;
7. eșecul intră în coada operațională, nu este ascuns.

Nu se șterg payment attempts sau refundurile. Corecțiile se fac prin evenimente compensatorii și audit.

## 6. Anularea de către client

Tokenul actual de anulare poate autoriza accesul la booking, dar operația financiară necesită verificări server-side suplimentare. UI-ul trebuie să afișeze înainte de confirmare:

- suma plătită;
- suma estimată a refundului;
- suma reținută și regula aplicată;
- caracterul ireversibil al anulării;
- datele salonului și canalul de suport.

## 7. Anularea de către salon

Numai owner/manager sau barber autorizat. Implicit se propune refund integral. Operația trebuie să includă motiv, actor, timestamp, notificarea clientului și actualizarea calendarului numai după înregistrarea sigură a intenției de refund.

## 8. No-show

Marcarea no-show nu trebuie să poată produce automat o captură/reținere nouă fără politica acceptată. Sunt necesare:

- rol autorizat;
- fereastră după ora programării;
- motiv și audit;
- notificarea clientului;
- mecanism de contestare;
- prevenirea schimbării repetate a statusului pentru obținerea unui rezultat financiar diferit.

## 9. Dovezi și versionare

Pentru fiecare plată se păstrează:

- versiunea politicii și textul/rezumatul afișat;
- timestampul acceptării;
- booking, serviciu, sumă și monedă;
- identitatea/contactul furnizat de client;
- evenimentele de anulare/reprogramare/no-show;
- comunicările relevante și receipt/reference IDs;
- actorii administrativi.

Retenția și accesul trebuie validate GDPR și juridic.

## 10. Excepții și suport

Ownerul poate acorda un refund mai favorabil clientului, în limita tehnică și juridică. Nu poate impune retroactiv o regulă mai nefavorabilă. Override-ul include motiv și audit.

Escaladări:

- refund failed/pending prea mult;
- plată reușită fără slot;
- plată duplicată;
- cont conectat restricționat/deconectat;
- dispute/chargeback;
- clientul contestă acceptarea politicii.

## 11. Textul public final

Înainte de production, politica trebuie transformată într-un text clar pentru consumatori, revizuit de avocat și consultant fiscal. Trebuie clarificate cel puțin:

- identitatea comerciantului și rolul Frizeo;
- caracterul avansului și momentul încheierii contractului;
- condițiile și termenele de anulare/reprogramare;
- tratamentul taxelor și refundurilor;
- procedura de reclamație și soluționare;
- facturarea/chitanța;
- protecția datelor și furnizorii implicați;
- drepturile obligatorii aplicabile serviciilor programate la o dată/oră specifică.

## 12. Teste de politică obligatorii

- limite exacte înainte/după cutoff și timezone Europe/Bucharest;
- DST;
- refund integral/parțial și mai multe refunduri;
- reprogramare cu preț egal/mai mare/mai mic;
- două anulări concurente;
- refund inițiat și webhook duplicat/out-of-order;
- no-show contestat;
- salon anulează după plată;
- late success și double booking;
- disconnected/restricted account;
- imposibilitatea refundului peste suma încasată.
