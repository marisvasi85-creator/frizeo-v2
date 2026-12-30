# Frizeo 3.0 · Configurare de test propusă

Nu schimba prețurile existente. Înainte de migrare, reconciliază clienții, abonamentele, trialurile și facturile Stripe cu subscriptions și salvează cohortele istorice. La 25 decembrie 2026 în staging existau patru trialuri legacy și o înregistrare activă, toate fără stripe_subscription_id. Verificarea contului Stripe rămâne separată.

1. În sandboxul Stripe creează Frizeo Pro Base, preț recurent lunar de 69 RON, și Frizeo Additional Barber, preț recurent lunar per unitate de 39 RON. Păstrează ID-urile separat. În Vercel, numai pentru staging, setează STRIPE_PRICE_PRO_BASE_TEST și STRIPE_PRICE_EXTRA_BARBER_TEST la cele două ID-uri Price. Ambele trebuie să fie active, distincte, lunare, licensed și în RON, chiar și pentru echipa cu un singur loc. Nu suprascrie STRIPE_PRICE_PRO sau STRIPE_PRICE_PRO_PLUS.
2. Un singur abonament per salon, baza în cantitate 1 și a doua poziție numai pentru locurile peste primul. Numără echipa pe server. Pentru 5 frizeri verifică 225 RON. Adăugările folosesc always_invoice și pending_if_incomplete cu prorata, reducerile la reînnoire. Nu acorda cote la modificări intermediare. La plată refuzată păstrează agenda și datele.
3. În Customer Portal permite actualizarea metodei de plată și consultarea facturilor. Dezactivează schimbarea directă a cantităților până la implementarea controlului echipei. Testează anularea la final de perioadă.
4. În configurarea staging izolat verifică STRIPE_SECRET_KEY de test și STRIPE_WEBHOOK_SECRET pentru https://staging.frizeo.ro/api/billing/webhook. Evenimente pentru abonamente și pachete: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed, invoice.payment_action_required. Păstrează separat fluxurile de refund și Connect. Retrimite factura plătită de două ori și verifică un singur grant per perioadă.
5. Pentru fiecare pachet poți configura un Price one-time RON prin FRIZEO_3_TOPUP_<WALLET>_<UNITĂȚI>_STRIPE_PRICE, unde WALLET este SMS, WHATSAPP sau MARKETING_AI. Fără ID se folosește price_data din comanda salvată. Verifică suma, moneda, plata și soldul după webhook.
6. Contabilul trebuie să confirme tratamentul TVA, facturarea, rotunjirea și documentele pentru rambursări. Connect procesează plățile clientului către salon, separat. Pentru Live este necesară aprobare explicită, configurare distinctă și verificarea tuturor mapărilor. Nu copia ID-uri sau secrete de test.

## Praguri economice orientative

La 25 decembrie 2026, sursa https://stripe.com/en-ro/pricing indică pentru carduri SEE standard 1,5% + 1 RON. Înainte de TVA, Billing și alte costuri, suma disponibilă după procesare este aproximativ 0,985 × preț − 1. Pentru Pro cu un frizer rămân 66,97 lei, iar la cinci rămân 220,63 lei. La 1.000 de unități costul maxim teoretic pe unitate este 0,283665 lei pentru SMS, 0,185165 lei pentru WhatsApp și 0,086665 lei pentru Marketing AI. Aceste limite nu sunt marje. Un SMS lung poate consuma mai multe segmente. Nu aproba oferta până la măsurarea tarifelor contractuale, consumului AI și costurilor fixe.

## Verificarea înainte de activare

- Folosește conturi și carduri de test. Activează Customer Portal doar în sandbox. Permite istoricul, schimbarea metodei de plată și anularea la final de perioadă. Blochează editarea directă a produselor și a cantităților.
- Verifică înregistrarea customer.metadata.tenant_id înainte de checkout. La nepotrivire, investighează asocierea. Nu suprascrie automat identificatorii. Numărul calculat include invitațiile neexpirate, care rezervă locuri. Este o ipoteză comercială ce necesită aprobare.
- O sesiune este valabilă 32 de minute. Blocarea concurentă durează 35 de minute și poate rămâne și după abandon sau eroare. Nu iniția o a doua plată. Verifică în Stripe dacă există deja un abonament pentru client.
- Verifică două poziții pentru cinci frizeri, cantități 1 și 4. Simulează refuz, autentificare suplimentară, succes, evenimente inversate și replay. O factură de prorata nu acordă cote noi. Cotele provin din liniile eligibile ale facturii inițiale sau de reînnoire.
- După un loc nou, verifică plata și schimbarea commercial_seats. Pentru reducere cere un loc liber. Verifică schedule-ul la reînnoire și la eliberare. Dacă update-ul schedule-ului eșuează după creare, inspectează schedule-ul în sandbox înainte de reîncercare. Reconcilierea din Consumabile acoperă abonamente deja asociate. Fără asociere, verifică evenimentul de checkout și retrimite-l numai după validare.
- Verifică depășirea locurilor în timpul checkoutului sau înainte de reducere. Accesul premium este suspendat la neconcordanță. Statusul financiar reflectă Stripe. Rezolvă diferența din secțiunea Locuri Pro și verifică din nou accesul și cotele.
- Oprirea funcțiilor noi nu înseamnă anularea contractelor. Păstrează webhookurile necesare reconcilierii. Nu șterge istoricul, soldurile, prețurile sau migrarea.
- Plățile salonului folosesc modulul Connect și propriul secret de webhook. Verifică separat plata integrală, avans fix/procentual și booking fără avans. Emiterea FGO este dezactivată pe staging.

Documentație consultată la 25 decembrie 2026: https://docs.stripe.com/api/subscriptions/update și https://docs.stripe.com/billing/subscriptions/quantities.

## Validare Stripe · Frizeo sandbox · 25 decembrie 2026

Verificare directă prin API Stripe, exclusiv livemode=false. Produsele recurente au interval lunar, cantitate licensed și monedă RON. În mediul de staging folosește aceste identificatoare publice de preț, împreună cu cheia sandboxului corespunzător.

| Variabilă | ID Price | Lei |
|---|---|---:|
| STRIPE_PRICE_PRO_BASE_TEST | price_1UqUMoCbCZEPbUud517FSduJ | 69 |
| STRIPE_PRICE_EXTRA_BARBER_TEST | price_1UqUMuCbCZEPbUuducXcPkmi | 39 |

Portalul implicit este activ cu istoric facturi, actualizare metodă de plată și anulare la finalul perioadei. Schimbarea directă a abonamentului este oprită. Endpointurile existente Billing și Connect indică staging și sunt active. Nu s-au modificat webhookurile.

- Facturi simulate Stripe pentru 1, 2, 3, 5 și 10 locuri au totalizat 69, 108, 147, 225 și 420 lei.
- Sesiunea Checkout pentru 5 locuri a returnat 225 lei. A rămas neplătită. Testele următoare au folosit separat API-ul Subscriptions.
- Client sintetic cu card Visa de test, fără tenant asociat. Abonament activ, factură plătită de 225 lei. Trecerea de la 5 la 6 locuri imediat după creare a generat subscription_update plătit de 39 lei. Este un test de început de perioadă, fără verificarea unei fracțiuni de lună.
- Client sintetic cu card de refuz. După o încercare, status incomplete, factură open și zero lei încasați. Ambele abonamente au cancel_at_period_end activat.
- Rămân de verificat configurația din Vercel, completarea Checkout din aplicație, sincronizarea tenantului, livrarea webhookurilor, acordarea cotelor și replay, reînnoirea și reducerea locurilor. Testele directe nu validează integrarea end-to-end.

## Validarea comercială izolată · 27 decembrie 2026

Preview-ul de bază pentru 82a2e10 este frizeo-vercel-n6s6vtkfh-marisvasi85-creators-projects.vercel.app. Ambele destinații active din Frizeo sandbox indică staging.frizeo.ro. În Vercel, variabilele STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_PRO_BASE_TEST, STRIPE_PRICE_EXTRA_BARBER_TEST, FRIZEO_3_CONNECT_STRIPE_KEY, FRIZEO_3_CONNECT_WEBHOOK_SECRET și FRIZEO_3_CONNECT_PAYMENTS sunt limitate la Preview pe branch-ul staging. Valorile secrete nu au fost citite. Variabilele legacy generale nu sunt suficiente.

1. Nu porni Checkout din Preview-ul de branch. Revenirea Billing, originea Connect și reconcilierea consumabilelor folosesc staging.frizeo.ro. O a doua destinație ar putea livra aceleași evenimente spre două versiuni cu acces la aceeași bază. Verificarea contului Stripe nu separă branch-urile.
2. Pentru test înainte de merge, coordonează o fereastră QA pentru un singur Preview la SHA-ul validat care servește și staging.frizeo.ro, cu aprobarea operatorului pentru schimbarea aliasului. Păstrează destinațiile existente. Verifică protecția Vercel, proiectul Supabase Staging, prețurile, identitatea sandbox și ambele semnături distincte. Nu copia secrete între medii. Revino la deploymentul precedent după verificare.
3. Cu owner QA și date sintetice, corelează tenant, customer, subscription, invoice, event și loturi la 1/2/3/5 locuri. La refuz și abandon verifică lipsa granturilor. Repetă evenimentele în ordine inversă. La pierderea callbackului folosește reconcilierea înainte de reîncercarea plății. Verifică prorata, reînnoirea, anularea și conservarea programărilor. Testează separat plățile Connect cu cont QA și fără legare la Billing.
