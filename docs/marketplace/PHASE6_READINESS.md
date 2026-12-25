# Frizeo 3.0 · Phase 6 · 25 decembrie 2026

PR #154 către staging, fără merge. Oferta este în validare. Producția și Stripe Live rămân în afara livrării.

## Model și promoții

Free permite 5 locuri pentru saloane noi, programări nelimitate și solduri cumpărate. Signup staging pornește Free. Trialurile istorice rămân separate. Pro costă 69 lei cu primul loc inclus și 39 lei în plus per loc. Soldul comun lunar este de 200 + 150 mesaje WhatsApp, 100 + 50 generări, 50 + 25 solicitări și 500 + 250 emailuri, unde al doilea număr se multiplică cu locurile suplimentare. Nu sunt incluse SMS. Sunt permise implicit cinci automatizări active.

Oferta Welcome este oprită. Adminul platformei configurează în /admin/promotions costul maxim estimat pe pachet, limita lunară de acordări și bugetul în bani. Nu activa până la validarea tarifelor contractuale. Un cost lipsă blochează acordarea. Bugetul include și operațiunile manuale și se serializează prin blocarea politicii. Nu se restituie bugetul la revocare. Costul introdus este o estimare manuală, fără verificarea automată a facturilor furnizorilor.

Ownerul cu email confirmat, salon cu telefon și slug, rezervări online active, frizer activ, serviciu activ și program săptămânal poate revendica pachetul după o vizită publică finalizată în trecut. Telefoanele clienților trebuie să difere de cel al salonului. Se deduplică salonul, ownerul și amprenta ultimelor nouă cifre ale telefonului. Programul exclusiv selectiv, rezervările istorice fără canal și saloanele cu telefon comun pot necesita analiză manuală. Regula reduce abuzul, dar nu dovedește prezența fizică și nu împiedică fraudarea cu identități și telefoane complet diferite.

Credite inițiale pentru 90 de zile: 20 WhatsApp, 10 SMS, 10 Marketing AI, 5 Asistent și 50 emailuri. Demo separat de șapte zile, activabil în perioada pachetului. Revocarea unui grant nu afectează alte granturi, inclusiv demo-ul deja activat. Accesul premium manual acoperă capabilitățile Premium Suite și Calendar, fără locuri, solduri sau activare Connect. Istoricul UI este limitat la ultimele 100 de evenimente. Conversia afișată este un indicator aproximativ al abonamentelor active după activare.

## AI și costuri

La verificarea staging, marketing_ai_generations conținea 10 loturi Gemini și 3 fallbackuri locale. Nu existau apeluri cu model sau cheie Phase 4 în usage_ledger. Modelul efectiv și consumul istoric nu pot fi deduse. În lipsa configurării explicite, codul preferă OpenAI când cheia există, apoi Gemini. Marketing AI poate folosi și șablonul local. Verifică MARKETING_AI_PROVIDER, MARKETING_AI_MODEL, OPENAI_MODEL și FRIZEO_ASSISTANT_MODEL. Nu am schimbat modelele. Nu folosi același identificator între provideri incompatibili.

| Model | Intrare USD / milion | Ieșire USD / milion | Rol |
|---|---:|---:|---|
| gemini-3.1-flash-lite | 0,25 | 1,50 | implicit Gemini, text |
| gpt-4o-mini | 0,15 | 0,60 | implicit OpenAI, verifică ciclul de viață înainte de lansare |
| gpt-5-nano | 0,05 | 0,40 | candidat, compatibilitatea cu tool calling și parametrizarea aplicației rămâne de testat |

Scriptul scripts/phase6-benchmark.mjs verifică separat două cazuri de marketing și două de asistență. Fără --execute nu face apeluri. Nu au fost disponibile chei. Latența, erorile, tokenii și calitatea nu au rezultate măsurate. Evaluează trei variante distincte în română, diacritice, păstrarea prețurilor și orelor, refuzul accesului între saloane și lipsa afirmațiilor inventate. Orice divulgare sau modificare neconfirmată elimină modelul. Testul textual nu înlocuiește QA cu instrumentele reale și autentificarea reală.

O generare cu trei variante salvate debitează un credit. Șabloanele locale eliberează rezervarea. O cerere reușită Asistent reprezintă un credit, indiferent de apelurile interne. Evenimentele de provider se înregistrează separat. Verifică FRIZEO_3_PREMIUM_RATES_JSON cu tarif, monedă, URL și dată. Costurile lipsă rămân necunoscute. Selectarea dinamică a modelelor din Super Admin și optimizarea după benchmark sunt restante.

## Ipoteze și surse pentru PHASE6_ECONOMICS.md

Consultate la 25 decembrie 2026. Reproducere cu Node 24 prin node --import ./tests/register-ts-paths.mjs scripts/phase6-economics.mjs.

- https://stripe.com/en-ro/pricing și https://stripe.com/en-ro/billing/pricing pentru procesare și Billing.
- https://ai.google.dev/gemini-api/docs/pricing și https://developers.openai.com/api/docs/models/gpt-4o-mini și https://developers.openai.com/api/docs/models/gpt-5-nano pentru text standard.
- https://resend.com/pricing pentru Pro și depășirea cotei. Tariful efectiv al contractului nu este confirmat.
- https://www.smso.ro/preturi/ pentru 0,0282–0,035 EUR pe SMS în oferta publică. Verifică tariful tranzacțional și segmentele reale înaintea debitării.
- WhatsApp Utility are estimări publice divergente. https://payperwa.com/whatsapp-api-pricing/rest-of-central-eastern-europe indică 0,0212 USD regional, https://messagemind.ai/whatsapp-pricing-calculator indică 0,029 USD pentru România. S-a folosit ipoteza mai scumpă, fără adaos BSP. Verifică moneda, destinația, categoria și tariful contului direct în Meta. Nu activa WhatsApp înainte de verificarea aprobărilor, template-urilor, consimțământului, retragerii și confirmărilor de livrare.

## Comunicare și verificări restante

Au fost salvate pe staging șapte șabloane custom cu cheile phase6_launch_1 până la phase6_launch_7, fără campanie. Previzualizare în Super Admin. Nicio trimitere. Separă notificarea administrativă de sold de campaniile comerciale. Prima comunicare se adresează ownerilor activi după validare. Urmează explicația Free/Pro, oferta pentru saloane eligibile, reactivarea, onboardingul, informarea de sold și beneficiile Pro. Pentru marketing verifică permisiunea, deduplicarea, dezabonarea și aprobarea înainte de programare. Segmentele din previzualizare sunt recomandări, nu liste materializate. Automatizarea completă a segmentelor Welcome și testul end-to-end al campaniei sunt restante.

Resend necesită expeditor verificat, webhooks și test pe destinatar sintetic. SMSO necesită expeditor aprobat și măsurarea segmentelor. Gemini și OpenAI necesită chei de proiect cu limite de cost. Stripe necesită pașii din STRIPE_SETUP_GUIDE.md. Condițiile contractuale, politicile de prelucrare, cumulul promoțiilor, prețurile finale și TVA necesită validare înainte de publicare.

### Actualizare Stripe din 25 decembrie 2026

După verificările inițiale, API-ul Frizeo sandbox a confirmat prețurile, plata de 225 lei, scenariul de refuz și adăugarea unui loc. Vezi STRIPE_SETUP_GUIDE.md. Validarea aplicației cu tenant și webhook rămâne deschisă.
