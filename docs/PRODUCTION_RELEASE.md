# Frizeo 3.0 — pregătire lansare producție

Acest document pregătește lansarea. Nu autorizează merge în `main`, deploy de producție, migrări pe Supabase Production sau schimbări în Stripe Live.

## Stare

- Branch: `cursor/frizeo-3-production-release-3b88`
- Bază: `main` `e5d6ed9`
- Staging integrat: `d9895e8`
- Catalog țintă: Free până la 5 locuri, Pro 69 lei, frizer suplimentar 39 lei
- Producția rămâne pe catalogul actual până când proprietarul aprobă lansarea și setează `FRIZEO_3_RELEASE=true`. Flagul pornește catalogul numai pe runtime-ul Vercel Production, hostul `www.frizeo.ro` sau `frizeo.ro`, și baza Production `shsompeyazrvswnjmlmw`. Preview, staging și local nu pot lansa catalogul.

## Ce rămâne oprit

- WhatsApp comercial
- SMS nou și pachetele SMS pe oferta nouă
- Stripe Connect, avansuri și plăți client, inclusiv dacă `FRIZEO_3_CONNECT_PAYMENTS` este deja setat
- Publicarea live Meta, TikTok și Google Business
- Pachetele de credite, cât timp Stripe Live pentru consumabile nu este configurat
- Campaniile de lansare
- Acceptarea DPA pe producție

Abonamentele legacy își păstrează beneficiile contractate. Migrarea de entitlements marchează planurile plătite existente ca `legacy_v1`. Checkout-ul catalogului nou răspunde `409` pentru `legacy_v1`.

## Cote lunare catalog

`grantPaidInvoiceCredits()` acordă cotele numai după `invoice.paid` pentru `subscription_create` și `subscription_cycle`. Replay-ul aceluiași eveniment și factura `subscription_update` de la upgrade-ul de locuri nu dublează soldul. WhatsApp rămâne `0`. Pachetele de credite rămân oprite în afara stagingului izolat.

Pro cu un loc primește 100 Marketing AI, 50 Assistant și 500 emailuri. Fiecare loc suplimentar adaugă 50/25/250.

Verificat local pe Sandbox, 2 ianuarie 2027: `salon-alpha-qa-salon` și `salon-beta-qa-salon` au câte un lot lunar 100/50/500. `salon-legacy` nu are loturi. Calea Live este aceeași funcție, cu `livemode=true` numai când `FRIZEO_3_RELEASE=true` pe runtime-ul Production. Nu a fost executată pe Stripe Live.

## Stripe Live, doar configurare

Nu crea și nu modifica prețuri Live din acest pas.

După aprobare:

1. În Stripe Live creează Pro 69 RON lunar și frizer suplimentar 39 RON lunar.
2. Pune ID-urile în `STRIPE_PRICE_PRO_BASE` și `STRIPE_PRICE_EXTRA_BARBER`.
3. Nu refolosi `price_1UqUMoCbCZEPbUud517FSduJ` și `price_1UqUMuCbCZEPbUuducXcPkmi`.
4. Păstrează `STRIPE_PRICE_PRO` și `STRIPE_PRICE_PRO_PLUS` până la tăierea catalogului vechi.
5. Webhook-ul Live rămâne `https://www.frizeo.ro/api/billing/webhook`.

## Migrări

Istoricul live Production a fost citit din dashboard-ul deja autentificat, prin `SELECT` pe `supabase_migrations.schema_migrations`. Nu s-a folosit OAuth CLI/MCP și nu s-a aplicat nicio migrare.

Rezultat confirmat: 39 de rânduri, de la `20260809110027 frizeo_email_phase2` până la `20261209164447 salon_review_policy`. Repo-ul are 116 fișiere. 88 de nume din repo lipsesc din istoricul live, inclusiv tot ce e înainte de 9 Aug 2026 și `20260809061044_frizeo_email_phase1.sql`. Nu rula `supabase db push` pe Production: CLI-ul ar încerca să aplice fișiere a căror schemă există deja.

Schema reală, verificată tot prin `SELECT`:
- există: `barber_reviews`, `barber_review_revisions`, `billing_refund_audits`, `salon_review_settings`
- lipsesc: `entitlement_catalog`, `marketing_connections`, `tenant_capabilities`, `salon_dpa_acceptances`, `frizeo3_demo_grants`, `frizeo3_credit_lots`, `frizeo3_professionals`, `frizeo3_email_campaigns`, `phase6_policy`, `phase6_promotions`

`20261211120000_barber_reviews` lipsește din istoric, deși tabelele există. Căutările `frizeo_v2` și `frizeo_3` nu au returnat nicio versiune.

Versiunile live nu coincid 1:1 cu fișierele din repo. Nu reaplica după numele din repo:
- live `20261001060933 billing_refund_audits` ↔ repo `20261001120000_billing_refund_audits.sql`
- live `20261025144535 salon_review_replies_and_reports` ↔ repo `20261025120836_salon_review_replies_and_reports.sql`
- live `20261209153322 salon_review_invites` ↔ repo `20261209160000_salon_review_invites.sql`
- live `20261209164447 salon_review_policy` ↔ repo `20261209161650_salon_review_policy.sql`

Înainte de aplicare, compară schema reală cu fiecare fișier. Aplică numai obiectele care lipsesc, în ordinea de mai jos.

Fișiere din octombrie–decembrie care nu trebuie omise din ordin, inclusiv integrările:

1. `20261001120000_billing_refund_audits.sql`
2. `20261005071701_frizeo_v2_integration_foundation.sql`
3. `20261005085530_frizeo_v2_integration_integrity.sql`
4. `20261005115158_frizeo_v2_credit_balance_fail_closed.sql`
5. `20261011073500_frizeo_v2_meta_oauth.sql`
6. `20261011085308_grant_service_role_json_contains_secret_key.sql`
7. `20261011092649_frizeo_v2_meta_publish.sql`
8. `20261011092839_frizeo_v2_meta_publish_caption.sql`
9. `20261011104534_frizeo_v2_meta_publish_destination_busy.sql`
10. `20261011143000_frizeo_v2_meta_publish_release_ambiguous.sql`
11. `20261018065000_frizeo_v2_meta_publish_claim_finished.sql`
12. `20261025120836_salon_review_replies_and_reports.sql`
13. `20261111120000_frizeo_v2_google_business.sql`
14. `20261111180000_frizeo_v2_tiktok_login.sql`
15. `20261111193000_frizeo_v2_tiktok_content_posting.sql`
16. `20261112093000_frizeo_v2_tiktok_draft_test.sql`
17. `20261112101500_frizeo_v2_tiktok_photo_publish_id.sql`
18. `20261112103000_frizeo_v2_tiktok_second_draft.sql`
19. `20261112115000_frizeo_v2_tiktok_photo_size.sql`
20. `20261114051851_frizeo_v2_google_mock_without_booking.sql`
21. `20261115064049_frizeo_v2_google_business_live_prep.sql`
22. `20261115070801_frizeo_v2_google_live_image.sql`
23. `20261115095424_frizeo_v2_google_production_post.sql`
24. `20261115102955_frizeo_v2_marketing_review_controls.sql`
25. `20261115141500_frizeo_v2_dpa_acceptance_draft.sql`
26. `20261115143000_frizeo_v2_dpa_document_hash.sql`
27. `20261115150000_frizeo_v2_dpa_electronic_acceptance.sql`
28. `20261122114500_frizeo_v2_meta_publish_trace.sql`
29. `20261130120000_frizeo_v2_tiktok_staging_tenant.sql`
30. `20261130123000_frizeo_v2_tiktok_refresh_lease.sql`
31. `20261209160000_salon_review_invites.sql` și `20261209161650_salon_review_policy.sql` — deja documentate pe Production, nu se reaplică orbește
32. `20261211120000_barber_reviews.sql` — tabelul există, versiunea lipsește din istoricul documentat
33. `20261219051410_frizeo_3_entitlements.sql`
34. `20261219053104_frizeo_3_consumables.sql`
35. `20261220090734_frizeo_3_professional_marketplace.sql` și `20261220090942_frizeo_3_marketplace_guardrails.sql`
36. `20261220094708_frizeo_3_premium_suite.sql`
37. `20261220110657_frizeo_3_connect_deposits.sql` — schema poate exista, plățile rămân oprite
38. `20261225083829_phase6_commercial.sql`
39. `20261225092540_phase6_pause_whatsapp.sql`
40. `20261231100000_frizeo3_email_launch_copy.sql`
41. `20270101090000_dpa_frizeo3_version.sql`, `20270101120000_dpa_frizeo3_version_0102.sql`, `20270101180000_dpa_frizeo3_production_version.sql`

Publicarea live Meta, TikTok și Google Business rămâne oprită după aceste migrări. Testul local este `scripts/test-production-migrations.sh`. Nu rula migrările pe Production din acest branch.

## Rollback

Deploymentul curent de producție este `dpl_65tQtVm2ecYNEVxKQC4XpeBcETpz`, commit `e5d6ed9`. Candidatul anterior este `dpl_4ePF2pZjvisJSYkhdNPKMmoaEMRZ`.

1. Dacă aplicația nouă e defectă și migrările nu au rulat, revino la `dpl_65tQtVm2ecYNEVxKQC4XpeBcETpz`.
2. Dacă `FRIZEO_3_RELEASE` a fost pornit, oprește flagul. Catalogul vechi revine numai dacă migrarea de entitlements nu a schimbat încă datele.
3. După migrări, rollback-ul de aplicație păstrează schema aditivă. Nu restaura backup-ul de dinainte de lansare dacă există programări create după lansare: restore-ul le-ar șterge.
4. Backup-ul Production rămâne obligatoriu înainte de prima migrare, pentru dezastru, nu ca rollback de rutină după bookinguri noi.
5. Nu șterge deploymenturile de rollback.

Rehearsal local: `scripts/test-production-rollback.sh`.

## Staging online, oprit

`staging.frizeo.ro` a fost deconectat de la proiectul Vercel. Domeniul răspunde acum `404`. Producția a rămas pe `www.frizeo.ro`.

Păstrate pentru restaurare:

- branch-ul git `staging`
- baza Staging `fanxxytfuhnakfdzwssd`
- deploymenturile staging READY, inclusiv `dpl_ABeCyAiXEgbDLuHwir2aiPWs6MqD`
- variabilele Preview, inclusiv cele WhatsApp cerute de PR 155 și integrările Meta, TikTok și Google Business

Configurația locală de dezvoltare este salvată în afara repo-ului, în `~/.frizeo-local-backup/`, cu permisiuni `600`. Inventarul Vercel fără valori este în același director. Ștergerea variabilelor Preview cere 2FA în dashboard; nu s-a șters nicio variabilă Production.

## Cron-job.org, verificat 2 ianuarie 2027

Cele 8 joburi țintesc numai `https://www.frizeo.ro`. Nu există joburi staging și nu există duplicate. Secretele nu au fost modificate.

- Active: Cleanup, Cleanup-trial
- Inactive: Booking Notifications, Remainder, Authorization/`salon-review-invites`, Frizeo Notion sync, Email Automations, Email Marketing Worker
- Cleanup a reușit azi la 9:00. Cleanup-trial a eșuat azi la 4:00 cu HTTP 402. Booking Notifications a eșuat ieri cu HTTP 402.
- Producția răspunde acum `200` pe homepage și `401` pe `/api/cron/cleanup` fără secret.

Nu șterge joburile de producție. Reactivează joburile inactive numai după o rulare 2xx.

Pentru restaurare: reatașează `staging.frizeo.ro` la proiect, pe branch-ul `staging`. Nu s-a șters baza Staging și nu s-a oprit proiectul Vercel.

Stripe Test webhook-urile încă țintesc URL-urile staging. Nu au fost modificate.

## Listă de lansare, neexecutată

Nu rula acești pași fără aprobarea proprietarului. Production, Stripe Live și baza Production au rămas neschimbate.

1. Backup Production `shsompeyazrvswnjmlmw`, înainte de orice migrare. Folosește backup-ul din dashboard-ul Supabase sau `pg_dump` într-un fișier local în afara repo-ului. Verificarea minimă: fișierul există, are dimensiune nenulă, `sha256` notat, restore de probă pe o bază locală, apoi `count(*)` pe `tenants`, `bookings`, `subscriptions` identic cu sursa. Nu rula backup-ul din acest branch fără aprobare.
2. Istoricul live are 39 de versiuni, ultima `20261209164447 salon_review_policy`. Nu rula `supabase db push`. Nu reaplica cele patru migrări deja prezente sub alte timestamp-uri și nu reaplica fișierele din iunie–august a căror schemă există deja.
3. Compară schema reală, apoi aplică numai obiectele lipsă, în ordinea din secțiunea Migrări, inclusiv octombrie–noiembrie. Nu reaplica `20261209160000` / `20261209161650`. Pentru `20261211120000_barber_reviews`, tabelele există deja; aplică numai dacă lipsește un obiect din fișier, apoi înregistrează versiunea. Pentru cotele lunare sunt obligatorii `20261219051410_frizeo_3_entitlements.sql`, `20261219053104_frizeo_3_consumables.sql`, `20261225083829_phase6_commercial.sql` și `20261225092540_phase6_pause_whatsapp.sql`.
4. În Stripe Live creează două prețuri recurente lunare RON: Pro 69 și frizer suplimentar 39. Nu refolosi `price_1UqUMoCbCZEPbUud517FSduJ` și `price_1UqUMuCbCZEPbUuducXcPkmi`. Păstrează webhook-ul `https://www.frizeo.ro/api/billing/webhook` și evenimentele `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed`. Nu crea prețuri Live pentru pachete sau WhatsApp.
5. În Vercel Production adaugă `STRIPE_PRICE_PRO_BASE` și `STRIPE_PRICE_EXTRA_BARBER` cu ID-urile Live. Păstrează `STRIPE_PRICE_PRO` și `STRIPE_PRICE_PRO_PLUS`. Nu pune `FRIZEO_3_CONSUMABLES=true` pe Production.
6. Deploy din `main` după merge aprobat. Deploymentul curent de rollback rămâne `dpl_65tQtVm2ecYNEVxKQC4XpeBcETpz`.
7. Abia după migrări și prețuri Live, setează `FRIZEO_3_RELEASE=true` pe Production. Flagul lipsește acum din env-ul Production. După prima factură Pro plătită, verifică loturile 100/50/500 și absența loturilor WhatsApp.
8. Lasă oprite WhatsApp, SMS nou, Connect, publicarea live Meta/TikTok/Google Business, pachetele de credite, campaniile și DPA pe producție.
9. Cron-job.org rămâne pe `https://www.frizeo.ro`. Păstrează joburile de producție. Nu schimba secretele în acest pas.

## Function Storage și Sentry

Build-urile de producție și staging apelau Sentry cu `SENTRY_AUTH_TOKEN` și primeau HTTP 401, Invalid token, la `releases new` și `releases deploys`. Pluginul reia tokenul din mediu dacă `authToken` lipsește, deci tokenul de build este scos cât timp upload-ul este oprit. Crearea release-ului și upload-ul de source maps rămân oprite până când `SENTRY_UPLOAD=true` și tokenul este înlocuit. DSN-ul de runtime nu a fost schimbat.

Preview-urile doar cu documentație nu se mai compilează. `archive/`, `docs/`, `tests/` și `scripts/` sunt excluse din trace-ul funcțiilor. Nu s-a șters niciun deployment.

Dezvoltarea Frizeo 3.0 trece pe local. `FRIZEO_3_LOCAL=true` pornește catalogul numai cu `next dev` și Supabase local pe portul 54321. QA local acceptat pe portul 3001. Pe MacBook: Colima sau Docker, Supabase CLI, apoi `bash scripts/setup-local-dev.sh`. `main` rămâne singurul deploy automat. Staging online este oprit; vezi secțiunea de pregătire de mai sus.
