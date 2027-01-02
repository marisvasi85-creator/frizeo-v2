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

Abonamentele legacy își păstrează beneficiile contractate. Migrarea de entitlements marchează planurile plătite existente ca `legacy_v1`.

## Stripe Live, doar configurare

Nu crea și nu modifica prețuri Live din acest pas.

După aprobare:

1. În Stripe Live creează Pro 69 RON lunar și frizer suplimentar 39 RON lunar.
2. Pune ID-urile în `STRIPE_PRICE_PRO_BASE` și `STRIPE_PRICE_EXTRA_BARBER`.
3. Nu refolosi `price_1UqUMoCbCZEPbUud517FSduJ` și `price_1UqUMuCbCZEPbUuducXcPkmi`.
4. Păstrează `STRIPE_PRICE_PRO` și `STRIPE_PRICE_PRO_PLUS` până la tăierea catalogului vechi.
5. Webhook-ul Live rămâne `https://www.frizeo.ro/api/billing/webhook`.

## Migrări

Istoricul de migrări din Production nu coincide 1:1 cu numele fișierelor din repo. Ultima versiune înregistrată este `20261209164447 salon_review_policy`. Tabelul `barber_reviews` există deja, deși `20261211120000_barber_reviews` nu apare în istoric. Producția nu are `entitlement_catalog`, marketplace, Connect, DPA sau catalogul Phase 6.

Înainte de aplicare, compară schema reală cu fiecare fișier. Nu reaplica orbește migrările istorice deja prezente în bază. Ordinea fișierelor noi, numai după aprobare și backup:

1. `20261005071701` până la `20261130123000` — fundație integrări, deja pe staging
2. `20261219051410_frizeo_3_entitlements.sql`
3. `20261219053104_frizeo_3_consumables.sql`
4. `20261220090734` și `20261220090942` — marketplace; runtime-ul urmează `phase1Enabled()` după migrări, cu oprire prin `FRIZEO_3_MARKETPLACE=false`
5. `20261220094708_frizeo_3_premium_suite.sql`
6. `20261220110657_frizeo_3_connect_deposits.sql` — schema poate exista, plățile rămân oprite
7. `20261225083829_phase6_commercial.sql`
8. `20261225092540_phase6_pause_whatsapp.sql`
9. `20261231100000_frizeo3_email_launch_copy.sql`
10. `20270101090000`, `20270101120000`, `20270101180000` — versiuni DPA

Testul local este `scripts/test-production-migrations.sh`. Nu rula migrările pe Production din acest branch.

## Rollback

Deploymentul curent de producție este `dpl_65tQtVm2ecYNEVxKQC4XpeBcETpz`, commit `e5d6ed9`. Candidatul anterior este `dpl_4ePF2pZjvisJSYkhdNPKMmoaEMRZ`.

1. Dacă aplicația nouă e defectă și migrările nu au rulat, revino la `dpl_65tQtVm2ecYNEVxKQC4XpeBcETpz`.
2. Dacă `FRIZEO_3_RELEASE` a fost pornit, oprește flagul și redeploy. Catalogul vechi revine numai dacă migrarea de entitlements nu a schimbat încă datele.
3. Un rollback de aplicație nu anulează o migrare. După migrări, restore-ul cere backup Supabase Production verificat înainte de lansare.
4. Nu șterge deploymenturile de rollback.

## Function Storage și Sentry

Build-urile de producție și staging apelau Sentry cu `SENTRY_AUTH_TOKEN` și primeau HTTP 401, Invalid token, la `releases new` și `releases deploys`. Pluginul reia tokenul din mediu dacă `authToken` lipsește, deci tokenul de build este scos cât timp upload-ul este oprit. Crearea release-ului și upload-ul de source maps rămân oprite până când `SENTRY_UPLOAD=true` și tokenul este înlocuit. DSN-ul de runtime nu a fost schimbat.

Preview-urile doar cu documentație nu se mai compilează. `archive/`, `docs/`, `tests/` și `scripts/` sunt excluse din trace-ul funcțiilor. Nu s-a șters niciun deployment.

Dezvoltarea Frizeo 3.0 trece pe local. `FRIZEO_3_LOCAL=true` pornește catalogul numai cu `next dev` și Supabase local pe portul 54321. Pe MacBook: Docker Desktop, Supabase CLI, apoi `bash scripts/setup-local-dev.sh`. Staging și preview-urile sunt oprite din configurarea Vercel. `main` rămâne singurul deploy automat.
