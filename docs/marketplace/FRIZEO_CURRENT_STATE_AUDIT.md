# Audit Frizeo — starea curentă și evoluția către marketplace

**Data auditului:** 12 decembrie 2026
**Branch auditat:** `main`
**Commit auditat:** `89b134488dd420d6c805d80ba40ea48da88a9748` (`feat(reviews): add independent barber ratings`)
**Referință staging comparată:** `origin/staging` la `1d84b7cb4978bfb6b533e4f381f4e4b4b197a1eb`
**Scop:** analiză statică a codului, migrărilor și documentației; fără modificări ale aplicației, bazei de date sau infrastructurii.

## 0. Rezumat executiv

Frizeo este în prezent o aplicație SaaS multi-tenant pentru programări, în care **salonul/tenantul este centrul modelului de date și al facturării**. Un frizer nu este încă o identitate profesională globală: este un rând `barbers` aparținând unui singur `tenant_id`, eventual asociat unui utilizator Supabase prin `user_id`. Varianta de înscriere „frizer independent” creează tot un tenant cu un singur frizer; nu creează o identitate separată de salon.

Există deja o bază importantă pentru marketplace:

- director public de saloane pe `/frizerii`, cu pagini pe oraș, hartă, filtre derivate din servicii și ratinguri;
- pagină publică de salon și pagină individuală de booking pentru fiecare frizer activ;
- sluguri, redirecturi, metadata, canonical URL, sitemap și date structurate;
- profil profesional de bază: fotografie, bio, contact, social media, locație și servicii;
- recenzii verificate după programări eligibile, separat pentru salon și frizer;
- invitații automate/manuale pentru recenzii, tokenuri securizate, limitare anti-spam și moderare pentru recenziile salonului.

Lipsurile structurale pentru un marketplace de tip MERO/Fresha sunt:

1. nu există entitatea globală `professional`, separată de cont și de apartenența la salon;
2. un rând `barbers` poate aparține unui singur tenant, iar slugul este unic doar în tenant;
3. reputația frizerului este legată de `barber_id` și `tenant_id`, nu de o identitate profesională persistentă;
4. directorul caută și afișează saloane, nu profesioniști individuali;
5. profilul public dispare din căutare, sitemap și rezolvarea URL-ului dacă frizerul este inactiv pentru booking;
6. clienții nu au identitate globală, cont, favorite sau istoric unificat;
7. serviciile, programul, calendarul și abonamentul sunt modelate direct în jurul perechii tenant–frizer.

**Recomandare preliminară:** evoluție incrementală în ordinea **A → B → C → D**. Mai întâi se consolidează paginile individuale existente; apoi se introduce identitatea profesională permanentă și apartenența la locații; după migrarea reputației și a rutelor se lansează marketplace-ul mixt; recenziile publice neverificate de o programare Frizeo trebuie introduse ultima dată, cu identitate și moderare distincte.

## 1. Metodă, limite și nivel de certitudine

### Demonstrat prin cod

Constatările marcate **Demonstrat** provin din codul TypeScript/React, migrările SQL și configurația Git aflate la commitul auditat. Referințele indică fișiere și funcții concrete.

### Neverificat în runtime

Acest audit nu s-a conectat la bazele live și nu a modificat nimic. Prin urmare, existența unei migrări în repository **nu demonstrează** că migrarea a fost aplicată pe staging ori production. Nu au fost verificate:

- lista efectivă a migrărilor aplicate în fiecare proiect Supabase;
- variabilele și secretele din runtime;
- configurația schedulerului extern și ultimele execuții ale cronurilor;
- datele reale, volumele, distribuția și calitatea lor;
- configurația DNS/CDN/hosting ori indexarea reală în motoarele de căutare.

Nu s-au rulat suite complete de teste. Directorul local neversionat `marketing/` a fost ignorat și nu face parte din audit.

## 2. Arhitectura actuală

### 2.1 Stack și structură

**Demonstrat.** Aplicația folosește:

- Next.js 16 App Router, React 19 și TypeScript;
- Tailwind CSS;
- Supabase pentru PostgreSQL, Auth, Storage și acces server/client;
- `@supabase/ssr` pentru sesiuni;
- Stripe pentru abonamente;
- Resend/Nodemailer pentru email;
- Google Calendar, SMS, Sentry, OpenAI și generare QR;
- Route Handlers Next.js ca strat de aplicație peste operațiile privilegiate `service_role`.

Repere: `package.json`, `app/`, `lib/`, `supabase/migrations/`, `next.config.ts`, `proxy.ts`, `lib/supabase/admin.ts`.

### 2.2 Multi-tenancy

**Demonstrat.** Tenantul este salonul sau afacerea. Majoritatea entităților operaționale conțin `tenant_id`; frizerii, serviciile, programările, abonamentul, notificările și recenziile sunt limitate la tenant. Apartenența utilizatorului este modelată prin `tenant_users`, iar selecția tenantului curent prin `user_active_tenant`.

Funcțiile SQL `get_current_tenant_id()`, `get_current_role()` și `get_current_barber_id()` oferă context pentru politicile RLS. Stratul server verifică suplimentar apartenența prin `getAdminSession()` și `requireTenantAccess()`.

Repere: `supabase/migrations/20260620_baseline_schema.sql`; `lib/auth/getAdminSession.ts`; `lib/auth/requireTenantAccess.ts`.

### 2.3 Relațiile principale

```mermaid
erDiagram
  AUTH_USER ||--o| PROFILE : are
  AUTH_USER ||--o{ TENANT_USER : apartine
  TENANT ||--o{ TENANT_USER : membri
  AUTH_USER ||--o{ BARBER : poate_reprezenta
  TENANT ||--o{ BARBER : contine
  TENANT ||--|| SUBSCRIPTION : factureaza
  PLAN ||--o{ SUBSCRIPTION : limiteaza
  BARBER ||--o{ BARBER_SERVICE : ofera
  BARBER ||--o{ WEEKLY_SCHEDULE : program
  BARBER ||--o{ DAY_OVERRIDE : exceptii
  BARBER ||--o| GOOGLE_ACCOUNT : calendar
  TENANT ||--o{ BOOKING : detine
  BARBER ||--o{ BOOKING : executa
  BARBER_SERVICE ||--o{ BOOKING : serviciu
  BOOKING ||--o| SALON_REVIEW : verifica
  BOOKING ||--o| BARBER_REVIEW : verifica
  TENANT ||--o{ SALON_REVIEW : reputatie
  BARBER ||--o{ BARBER_REVIEW : reputatie
  TENANT ||--o{ REVIEW_INVITE : solicita
```

Observație: `AUTH_USER` este `auth.users`; clientul unei programări nu este o entitate, ci un set de câmpuri pe `bookings`.

### 2.4 Schema relevantă

| Entitate | Chei/legături relevante | Rol actual |
|---|---|---|
| `tenants` | `id`, `slug`, `directory_listed`, locație | salon/afacere și unitate de facturare |
| `profiles` | `id = auth.users.id` | profil intern al utilizatorului autentificat |
| `tenant_users` | `tenant_id`, `user_id`, `role` | membership și rol owner/manager/barber |
| `user_active_tenant` | `user_id`, `tenant_id` | tenantul activ în interfața admin |
| `barbers` | `tenant_id`, `user_id?`, `slug`, `active` | prestator operațional în cadrul salonului |
| `barber_services` | `tenant_id`, `barber_id` | servicii și prețuri per frizer |
| `barber_weekly_schedule` | `barber_id` | disponibilitate săptămânală |
| `barber_day_overrides` | `barber_id` | excepții/vacanțe |
| `bookings` | `tenant_id`, `barber_id`, `barber_service_id` | programare și date de contact client |
| `salon_reviews` | `tenant_id`, `booking_id`, `subject_key` | reputația salonului |
| `barber_reviews` | `tenant_id`, `barber_id`, `booking_id`, `subject_key` | reputația rândului local de frizer |
| `subscriptions` | `tenant_id`, `plan_id` | facturare și entitlement la nivel de tenant |
| `barber_invitations` | `tenant_id`, email, token | onboarding de echipă |
| `slug_redirects` | slug vechi/nou | continuitatea URL-urilor |

Repere: `supabase/migrations/20260620_baseline_schema.sql`, `20260905120000_barber_slug_unique_per_tenant.sql`, `20260914180000_account_deletion_requests.sql`, `20260915140000_barber_service_delete_keeps_bookings.sql`, `20261209161650_salon_review_policy.sql`, `20261211120000_barber_reviews.sql`.

### 2.5 Autentificare, roluri și RLS

**Demonstrat.** Autentificarea este Supabase Auth. Rutele admin sunt protejate de sesiune în `proxy.ts`, apoi paginile/API-urile folosesc verificări server-side. Operațiile publice sensibile trec prin API-uri Next.js cu rate limiting și `service_role`; browserul nu primește cheia privilegiată.

Migrările de hardening elimină inserarea directă în `tenant_users`, crearea directă de tenant și accesul public la `bookings`. Politicile finale refăcute pentru `bookings` permit ownerului/managerului acces la tenant, iar frizerului numai la propriul `barber_id`. Funcțiile privilegiate au `search_path` fixat și execuția RPC este revocată pentru `anon`/`authenticated`.

Repere: `proxy.ts`; `supabase/migrations/20260626_rls_hardening.sql`; `20260702_supabase_linter_fixes.sql`; `20260707_tenant_security_hardening.sql`; `20260726_rls_legacy_cleanup_and_rpc.sql`.

**Risc/neverificat:** migrările refac politici succesiv; numai inspecția `pg_policies`, a granturilor și a funcțiilor din fiecare bază live poate confirma starea finală. Unele vizualizări publice sunt recreate în lanțul de migrări; trebuie verificat în runtime că au `security_invoker`/proprietăți sigure și nu ocolesc RLS.

### 2.6 Matrice de permisiuni

| Funcție | Owner | Manager | Barber | Client/anon | Platformă |
|---|---:|---:|---:|---:|---:|
| Administrare salon, logo, galerie | Da | Nu în pagina principală de salon | Nu | Nu | Da, contextual |
| Membri/invitații frizeri | Da | Da | Nu | Acceptare prin token | Da |
| Vizualizare toate programările tenantului | Da | Da | Nu | Numai propriul token | Da |
| Programări proprii frizerului | Da dacă este frizer activ | Da dacă are identitate de frizer | Da | creare publică | Da |
| Profil/servicii/program propriu | Dacă `actsAsBarber` | Dacă are barber asociat | Da | Citire publică limitată | Da |
| Setări notificări tenant | Da | Da | Citire | Nu | Da |
| Recenzii salon și răspuns owner | Da | Da | Nu | Citire publică / creare cu token | Moderare globală |
| Recenzii proprii frizerului | Dacă are barber asociat | Dacă are barber asociat | Da | Citire publică / creare cu token | Acces service-role |
| Billing și plan | Da | Nu | Nu | Nu | Da |

Repere: `app/admin/components/adminNav.ts`, `lib/auth/getAdminSession.ts`, `lib/auth/requireTenantAccess.ts`, `app/admin/salon/page.tsx`, `app/admin/reviews/page.tsx`, `app/admin/my-reviews/page.tsx`.

### 2.7 Staging versus production/main

**Demonstrat din Git, nu din mediile live.** `main` și `origin/main` indică commitul auditat. `origin/staging` este la `1d84b7c`; diferența față de main este mare: 199 fișiere, aproximativ 27.129 inserții și 236 ștergeri. Staging include fundații și fluxuri suplimentare pentru integrări și publicare Meta, TikTok și Google Business, plus documente/DPA și migrări aferente. Commiturile de recenzii apar în ambele istorii pe ramuri cu ascendență diferită.

**Concluzie:** pentru domeniul marketplace/recenzii, codul de pe main conține deja implementarea recentă a ratingurilor individuale. Staging are însă un domeniu suplimentar de integrări care poate afecta schema, navigația și profilurile de marketing. Nu se poate afirma din Git dacă bazele live sunt sincronizate cu migrările din ramurile lor.

## 3. Identitatea frizerilor

### 3.1 Creare și identificare

**Demonstrat.** Sunt trei căi principale:

1. signup „independent”: creează tenant, owner, subscription și un rând `barbers` activ;
2. signup „salon”: creează tenant și owner; ownerul poate opta să lucreze și ca frizer;
3. invitație: owner/manager creează `barber_invitations`, iar acceptarea creează cont Auth, membership și rând `barbers`.

Identificatorul operațional este `barbers.id`; identitatea de login este `barbers.user_id`; contextul de salon este `barbers.tenant_id`.

Repere: `app/api/auth/signup/route.ts::POST`; `app/api/barbers/invite/route.ts::POST`; `app/api/barbers/accept-invite/route.ts::POST`.

### 3.2 Owner, manager și barber

- `owner` și `manager` sunt roluri de membership în `tenant_users`.
- `barber` este simultan un rol posibil și o entitate operațională separată în `barbers`.
- Un owner/manager poate avea și un rând `barbers`, caz în care poate lucra în calendar.
- `actsAsBarber` este dedus din existența/activarea rândului din tenantul curent.

Această dualitate este funcțională, dar creează ambiguitate între „rol organizațional” și „profesie”. Pentru marketplace ele trebuie separate explicit.

### 3.3 Poate exista independent de salon?

**Nu, nu în modelul actual.** „Independent” înseamnă un tenant cu un singur profesionist. `barbers.tenant_id` este obligatoriu, serviciile, programul, bookingul, planul și reputația sunt toate ancorate în acel tenant.

### 3.4 Poate același utilizator aparține mai multor saloane?

**Parțial.** Schema și `getAdminSession()` pot încărca mai multe membershipuri și mai multe rânduri `barbers` pentru același `user_id`, selectând tenantul activ. Totuși, fluxul standard de acceptare a invitației respinge emailul care are deja cont Auth. Rezultatul este o capabilitate latentă în model, dar nu un flux suportat end-to-end.

Repere: `lib/auth/getAdminSession.ts::getAdminSession`; `app/api/barbers/accept-invite/route.ts::POST`.

### 3.5 Invitație, transfer, dezactivare și eliminare

- invitația este permisă ownerului/managerului și limitată de plan;
- dezactivarea păstrează rândul și datele, dar îl scoate din bookingul public;
- ștergerea este refuzată dacă există programări și nu permite ștergerea barberului owner;
- nu există flux de transfer al unui profesionist între saloane;
- ștergerea manuală a barberului curăță setări/program/servicii, dar codul analizat nu elimină explicit membershipul `tenant_users` sau utilizatorul Auth;
- fluxul de ștergere a contului poate lăsa `barbers.user_id = NULL`, păstrând istoricul operațional.

Repere: `app/api/barbers/toggle/route.ts::POST`; `app/api/barbers/delete/route.ts::POST`; `app/api/barbers/owner-role/route.ts::POST`; `supabase/migrations/20260914180000_account_deletion_requests.sql`.

**Risc:** ștergerea unui barber fără programări, dar cu alte referințe, trebuie verificată integral; `barber_reviews.barber_id` are `ON DELETE CASCADE`. Modelul corect pentru marketplace ar păstra reputația pe identitatea profesională și ar închide doar apartenența la locație.

### 3.6 Ce se întâmplă când părăsește salonul

În fluxul suportat, frizerul este dezactivat. Programările și recenziile rămân pe vechiul `barber_id` și tenant. Nu există mutare sau agregare către un profil nou. Dacă este creat un nou rând la alt salon, acesta pornește cu alt `barber_id`, alt slug local și fără reputația veche.

### 3.7 Administrare individuală și date profesionale

Frizerul își poate administra profilul, avatarul, slugul/linkul, bio, telefonul, social media, locația, serviciile, programul, excepțiile, Google Calendar și anumite reguli de acces la booking. Ownerul/managerul poate gestiona echipa și calendarul în limitele rolului.

Există: fotografie, nume afișat, bio, telefon, Instagram, Facebook, TikTok, slug, locație, servicii și prețuri. Nu există model dedicat pentru specializări, categorii profesionale validate, portofoliu per frizer, acreditări, experiență, limbi sau istoric de locuri de muncă. Galeria actuală este a salonului.

Repere: `app/admin/profile/page.tsx`; `app/admin/services/page.tsx`; `app/admin/settings/page.tsx`; `app/api/barber/avatar/route.ts`; `app/api/barber/public-link/route.ts`; `20260710_barber_social_links.sql`.

## 4. Marketplace și pagini publice

### 4.1 Directorul `/frizerii`

**Demonstrat.** Directorul listează saloane care au oraș, slug, cel puțin un barber activ și, dacă migrarea este detectată, `directory_listed = true`. Datele sunt agregate pe tenant. Lista este ordonată alfabetic după numele salonului.

Filtrarea este client-side după etichete de servicii deduse din denumirile serviciilor active ale frizerilor. Există pagini pe oraș, hartă și număr de rezultate. Nu există căutare text, filtrare după distanță/preț/disponibilitate/rating și nici sortare selectabilă. Ratingul salonului este afișat, dar nu influențează ordinea.

Repere: `app/(marketing)/frizerii/page.tsx`; `app/(marketing)/frizerii/[city]/page.tsx`; `DirectorySalonBrowser.tsx::DirectorySalonBrowser`; `DirectoryMap.tsx`; `lib/seo/directorySalons.ts::listDirectorySalons`.

### 4.2 Pagini publice și URL-uri

| Rută | Entitate/rol | Stare |
|---|---|---|
| `/frizerii` | director saloane | complet funcțional, căutare limitată |
| `/frizerii/[city]` | director saloane pe oraș | complet |
| `/frizerii/harta` | vedere dedicată cu hartă | implementată prin ruta dinamică |
| `/booking/salon/[slug]` | profil salon + echipă + recenzii | complet |
| `/booking/salon/[slug]/[barberSlug]` | profil/booking frizer în salon | complet pentru barber activ |
| `/booking/[barberId]` | link stabil pe UUID | complet pentru barber activ |
| `/[tenantSlug]/[barberSlug]` | URL legacy | redirect permanent către canonical |
| `/review/[token]` | recenzie verificată | complet |
| `/cancel/[token]`, `/reschedule/[token]` | autoservire client | complet |

Slugul barberului este unic numai în interiorul tenantului. Nu există un slug global al profesionistului și nici o rută publică independentă de locație.

Repere: `app/booking/salon/[slug]/page.tsx`; `app/booking/salon/[slug]/[barberSlug]/page.tsx`; `app/booking/[barberId]/page.tsx`; `app/[tenantSlug]/[barberSlug]/page.tsx`; `lib/slugs/slugRedirects.ts`.

### 4.3 SEO

Există metadata server-side, canonical URL, sitemap, JSON-LD pentru salon și barber, pagini statice pe oraș și redirecturi de slug. Sitemapul include pagini de oraș și pagini de booking ale barberilor activi. Salonul intră practic în ecosistemul SEO dacă are profesioniști activi/listabili.

Repere: `app/sitemap.ts`; `lib/seo/salonSeo.ts`; `lib/seo/salonJsonLd.ts`; `lib/seo/barberBookingJsonLd.ts`; `lib/seo/createPageMetadata.ts`.

### 4.4 Căutare individuală și profil fără booking

**Lipsă.** Frizerii sunt vizibili în pagina salonului, dar nu pot fi căutați ca entități în director. Rezolvarea publică și sitemapul filtrează `active = true`; un profesionist fără booking activ nu are un profil de marketplace stabil. `booking_access_mode` poate restrânge clienții noi, dar nu reprezintă un mod explicit „profil public fără programări”.

## 5. Sistemul de recenzii

### 5.1 Model și eligibilitate

Există două agregate distincte:

- `salon_reviews`, legat de tenant și opțional de booking;
- `barber_reviews`, legat de tenant, barber și opțional de booking.

Formularul deschis prin token permite evaluarea separată a salonului și a frizerului. Vizita trebuie să fie `confirmed` sau `completed`, să se fi încheiat în fusul Europe/Bucharest și să nu fie anulată/no-show/expirată. Linkul are o perioadă de valabilitate de 90 zile.

Repere: `lib/reviews/eligibility.ts::canClientLeaveReview`; `app/review/[token]/page.tsx`; `app/api/reviews/create/route.ts::POST`; `20260724_reviews_city_seo.sql`; `20261211120000_barber_reviews.sql`.

### 5.2 Identificarea clientului și duplicate

Nu este un cont verificat. `subject_key` este derivat din email normalizat sau, numai când nu este ambiguu, din telefon normalizat. Indexurile parțiale impun o singură recenzie activă per client+salon și o singură evaluare activă per client+barber+tenant. Dacă aceeași persoană trimite din nou, recenzia existentă este actualizată și versiunea veche este salvată în tabelul de revizii.

Repere: `lib/reviews/clientKey.ts::reviewSubjectKey`; `lib/reviews/reviewSubject.ts::resolveReviewSubjectKey`; `20261209161650_salon_review_policy.sql`; `20261211120000_barber_reviews.sql`.

**Limită:** emailul/telefonul și posesia tokenului sunt dovezi rezonabile pentru flux, dar nu constituie identitate globală verificată. Numere comune și emailuri lipsă pot produce cazuri necorelate.

### 5.3 Publicare, actualizare și calcul rating

Recenziile publice ale salonului sunt filtrate după `approved`, `active`, statusul bookingului și concordanța tenantului. Media și numărul sunt calculate la citire. Ratingul barberului este agregat din `barber_reviews` active și aprobate.

**Problemă demonstrată:** `getBarberReviewSummary()` nu revalidează statusul bookingului precum fluxul de salon. Dacă statusul unei programări se schimbă ulterior sau datele sunt inserate pe altă cale, ratingul barberului poate rămâne în agregat. În plus, statistica de echipă din `app/admin/reviews/page.tsx` nu filtrează explicit `approved = true`, deși sumarul public o face.

Repere: `lib/reviews/salonReviews.ts`; `lib/reviews/barberReviews.ts::getBarberReviewSummary`; `lib/seo/directorySalons.ts::attachDirectoryRatings`; `app/admin/reviews/page.tsx`.

### 5.4 Moderare, raportare și răspunsuri

Pentru salon există răspuns owner/manager, raportare, coadă de platformă, ascundere/reactivare și jurnal de evenimente. Pentru barber există raportare de către propriul frizer, dar nu a fost identificat un flux UI complet de rezolvare a rapoartelor individuale și nici răspuns public al frizerului.

Repere: `app/admin/reviews/actions.ts`; `lib/reviews/salonReviewModeration.ts`; `app/admin/review-reports/page.tsx`; `app/admin/my-reviews/actions.ts`; `barber_review_reports` din migrarea 20261211120000.

### 5.5 Solicitări, cron, email, securitate și QR

- automat: cronul `/api/cron/salon-review-invites` procesează maximum 20 per execuție;
- manual: owner/manager poate trimite email, copia linkul sau pregăti WhatsApp;
- public: clientul poate cere link prin email, cu răspuns generic anti-enumerare;
- securitate: token aleator dedicat, fallback legacy, rate limiting, acces server-side;
- anti-spam: pauză de 30 zile, maximum 3 solicitări proactive per contact și tenant, cooldown email, opt-out și tracking pe canal;
- branding: emailul folosește salonul/logo și linkul unic;
- QR: există generator QR pentru linkul general de booking în Marketing AI, nu un flux demonstrat de QR unic pentru recenzia unei vizite.

Repere: `app/api/cron/salon-review-invites/route.ts`; `lib/reviews/reviewInvites.ts::processAutomaticReviewInvites`; `lib/reviews/reviewPolicy.ts`; `lib/reviews/invitePolicy.ts`; `app/api/reviews/invite/route.ts`; `app/api/reviews/request/route.ts`; `lib/marketing-ai/qrCode.ts`.

### 5.6 Schimbarea salonului

Ratingul individual nu se transferă. El aparține vechiului `barber_id` și vechiului `tenant_id`. Pentru reputație portabilă trebuie introdus un `professional_id`, iar recenzia trebuie să indice persoana permanentă și separat locația/vizita la care a fost obținută.

## 6. Identitatea clienților

### 6.1 Starea curentă

Clientul este identificat prin `client_name`, `client_phone` și opțional `client_email` pe fiecare booking. Numele/telefonul/emailul pot fi salvate în browser, în `localStorage`, pentru completarea următoarei programări. Nu există tabel `clients`, cont client, favorite sau istoric global pentru client.

Telefonul și numele sunt obligatorii la confirmarea programării; emailul poate lipsi. Istoricul există administrativ prin interogarea bookingurilor din tenant și într-un instrument intern al asistentului, nu ca funcție self-service pentru client.

Repere: `app/api/bookings/create/route.ts::POST`; `lib/bookings/savedClientDetails.ts`; `lib/assistant/tools/clientHistory.ts`; `app/api/bookings/by-token/route.ts`.

### 6.2 Direcție pentru conturi opționale

Este fezabil să se adauge conturi opționale fără a bloca guest booking. Model recomandat:

- `customer_profiles` global, legat opțional de `auth.users`;
- `customer_identities` pentru email/telefon verificat;
- `booking_customer_links` cu stare `claimed/verified` și audit;
- `favorites` către salon/professional;
- politici de vizibilitate care permit clientului numai propriile programări revendicate.

**Riscuri:** preluare frauduloasă a istoricului pe baza unui telefon reciclat, enumerare prin email/telefon, unirea greșită a persoanelor, expunerea istoricului între saloane și folosirea datelor în alt scop decât cel comunicat. Legarea retrospectivă trebuie făcută doar după verificarea canalului și cu jurnal/audit; datele brute nu trebuie folosite automat ca identitate globală.

## 7. Programări, administrare și impact structural

### 7.1 Dependențe actuale

Fluxul este: tenant → barber → serviciu/program/disponibilitate → booking. API-ul de sloturi și rezervarea aleg un `barber_id`; procedura de booking derivă tenantul din barber, validează serviciul pentru același barber/tenant, calculează durata server-side și previne suprapunerea. Calendarul Google este asociat barberului.

Repere: `app/api/slots/route.ts`; `app/api/bookings/hold/route.ts`; `app/api/bookings/create/route.ts`; `lib/bookings/reservePendingHold.ts`; `supabase/migrations/20260726_rls_legacy_cleanup_and_rpc.sql::create_booking_safe_v2`; `20260816180000_booking_overlap_concurrency.sql`.

Componente dependente direct de `tenant_id` și/sau `barber_id`: servicii, program, excepții, acces clienți, Google Calendar, bookings, rapoarte, notificări, recenzii, SEO public, invitații și limite de plan.

### 7.2 Profil independent

Adăugarea doar a unui profil global, fără a schimba motorul de booking, este posibilă dacă se introduce o separare:

- `professionals`: identitate, nume public, slug global, bio și reputație;
- `professional_memberships`/`provider_assignments`: legătura cu un tenant/locație, rol, stare și interval temporal;
- rândul operațional actual `barbers` devine o asignare sau primește `professional_id` în prima etapă.

Bookingurile pot continua să indice `barber_id` pentru compatibilitate, dar recenziile noi și profilul public trebuie să indice și `professional_id`.

### 7.3 Apartenență la mai multe saloane

Necesită disponibilitate per locație, servicii/prețuri per locație, reguli anti-overlap între locații, alegerea calendarului, permisiuni distincte și un tenant activ clar în admin. Un singur program global nu este suficient. Trebuie decis dacă salonul poate edita profilul global sau doar asignarea locală.

### 7.4 Abonamente și facturare

Abonamentul este per tenant. Limita numără barberii activi și invitațiile pending; Pro+/Custom permit invitații, iar un profesionist în două saloane ar consuma în modelul actual câte un loc în fiecare. Acest lucru poate fi păstrat ca „seat per location”, dar trebuie declarat comercial. Dacă marketplace-ul facturează și profesionistul independent, va fi necesară separarea dintre abonamentul organizației, seatul la locație și eventual abonamentul/commission-ul profesionistului.

Repere: `lib/limits/checkBarberLimit.ts::getBarberLimitState`; `lib/billing/plans.ts::planAllowsBarberInvites`; `lib/billing/checkBookingLimit.ts`; `lib/billing/enforcePlanSeatLimits.ts`.

## 8. Inventarul funcțional — grad de implementare

| Capabilitate | Stare | Observație |
|---|---|---|
| Multi-tenant salon | Complet | model central și RLS |
| Roluri owner/manager/barber | Complet | rol organizațional + entitate barber |
| Cont cu mai multe tenanturi | Parțial | schema/session da; invitația existentului nu |
| Profil profesional de bază | Complet | în cadrul salonului |
| Identitate profesională globală | Lipsă | nu există `professional_id` |
| Director public saloane | Complet | filtre simple, ordine alfabetică |
| Căutare individuală profesioniști | Lipsă | nu sunt entități în director |
| Profil public fără booking | Lipsă | filtrat prin `active` |
| Booking, disponibilitate, servicii | Complet | per barber/tenant |
| Multi-location per profesionist | Lipsă | fără asignare globală |
| Recenzii salon verificate | Complet | eligibilitate și moderare |
| Rating individual barber | Parțial | public, dar reputație neportabilă și moderare incompletă |
| Recenzii publice fără booking Frizeo | Lipsă | nu există marcaj verified/unverified |
| Solicitări automate/manuale review | Complet | email/link/WhatsApp pregătit |
| Anti-spam review | Complet | tenant-scoped |
| Cont client global | Lipsă | numai date pe booking |
| Favorite și istoric global | Lipsă | necesită identitate client |
| SEO salon/booking | Complet | metadata/canonical/JSON-LD/sitemap |
| SEO profesionist global | Lipsă | slugul este tenant-scoped |
| Stare live a migrărilor | Neverificat | necesită audit read-only în Supabase |

## 9. Scenarii de dezvoltare

### A. Extinderea paginilor individuale de booking

**Reutilizabil:** ruta canonical existentă, UUID link, profilul barberului, servicii, ratinguri, SEO, JSON-LD, calendar și booking.

**De extins:** portofoliu, specializări, descriere bogată, disponibilitate următoare, prețuri agregate, filtre, galerie per barber, profil-only mode și vizibilitate independentă de `active`.

**De construit:** eventual o pagină editorială separată de componenta de booking și un index de profesioniști derivat din barberii existenți.

**DB:** câmpuri/tabele de profil și portofoliu; stare separată `profile_published`/`booking_enabled`; taxonomie de specializări.

**Riscuri:** dublarea URL-urilor și canonical incorect, expunerea datelor interne, profile inactive accidental publice, coliziuni de slug.

**Complexitate:** medie. **Impact existent:** redus, dacă URL-urile actuale rămân canonical sau au redirect permanent.

**Ordine:** model de publicare → componentă profil → SEO → director/testare indexare.

### B. Identitate profesională permanentă separată de salon

**Reutilizabil:** conturile Auth, profilele barber, serviciile și bookingurile ca asignări locale, recenziile și redirecturile.

**De extins:** `barbers` cu `professional_id`, sesiunea admin, invitațiile pentru utilizatori existenți, drepturile asupra profilului, reputația și auditul apartenenței.

**De construit:** `professionals`, slug global, membership/asignare cu intervale și stări, revendicare/verificare, transfer și reguli de ownership al profilului.

**DB:**

- `professionals(id, primary_user_id?, global_slug, display_name, ... )`;
- `professional_users` dacă profilul poate avea mai mulți administratori;
- `professional_memberships(professional_id, tenant_id, local_barber_id, status, starts_at, ends_at, role)`;
- `professional_id` nullable/backfilled pe `barbers`, bookings și reviews;
- indexuri și politici RLS pentru control separat global/local.

**Riscuri:** deduplicarea persoanelor, preluarea frauduloasă a unui profil, conflicte între salon și profesionist, scurgerea datelor între tenanturi, migrarea reputației greșite.

**Complexitate:** mare. **Impact existent:** mediu; poate fi făcut compatibil prin dual-write și backfill controlat.

**Ordine:** decizii ownership → schemă aditivă → backfill → dual-read/write → revendicare → migrare URL/reputație → eliminarea dependențelor vechi.

### C. Marketplace comun pentru saloane și frizeri

**Reutilizabil:** `/frizerii`, datele de locație, harta, filtrele de servicii, cardurile, ratingurile și SEO.

**De extins:** căutare full-text, geo/distanță, disponibilitate, preț, rating, tip rezultat, ranking și paginare. Directorul trebuie să returneze rezultate eterogene salon/profesionist.

**De construit:** index/search view sau motor de căutare, profil global, ranking, analytics de marketplace, moderare profil, deduplicare și landing pages.

**DB:** materialized/search view cu locații și agregate; geospatial/PostGIS dacă se dorește distanță; taxonomii; tabele de favorite și eventual promovare/sponsorizare.

**Riscuri:** performanță și interogări N+1, ranking părtinitor, conținut duplicat, profiluri vechi, scraping, SEO doorway pages și inconsistență a disponibilității.

**Complexitate:** foarte mare dacă include ranking și geo; mare pentru MVP. **Impact existent:** ridicat în navigație, dar mic asupra bookingului dacă se păstrează motorul actual.

**Ordine:** scenariul B → index unificat read-only → UI/filtre → SEO → ranking/analytics → monetizare.

### D. Recenzii publice fără programare Frizeo

**Reutilizabil:** tabelele de review/revisions/reports, UI-ul, agregarea, moderarea, subject key, email și anti-spam.

**De extins:** sursă, nivel de verificare, dovadă, contestare, fraud scoring, rate limiting pe autor/dispozitiv și calcul separat al ratingurilor.

**De construit:** identitate verificată a autorului, flux de dovadă/claim, moderare consolidată și afișare clară „vizită verificată Frizeo” versus „recenzie publică”.

**DB:** `review_source`, `verification_level`, `author_customer_id`, `evidence_status`, timestamps de verificare, audit și agregate separate. Constrângerile de unicitate nu trebuie bazate numai pe contact furnizat liber.

**Riscuri:** fraudă, defăimare, spam coordonat, drept de răspuns/contestație, GDPR, manipularea ratingului și pierderea încrederii. Ratingul combinat nu trebuie să ascundă proporția recenziilor neverificate.

**Complexitate:** mare. **Impact existent:** ridicat asupra încrederii și moderării; tehnic poate fi aditiv.

**Ordine:** identitate client/profesională → politică de moderare și business → schemă cu proveniență → pilot limitat → agregate separate → lansare.

## 10. Datorii tehnice și riscuri prioritizate

### P0 — înainte de marketplace

1. **Verificarea driftului DB:** migrările existente nu confirmă schema live; comparați read-only `schema_migrations`, `pg_policies`, granturile, funcțiile și indexurile pe staging/production.
2. **Identitate și ownership:** definiți proprietarul profilului global și procesul de revendicare/transfer.
3. **Izolarea tenanturilor:** orice membership multi-salon trebuie testat contra accesului transversal la clienți, bookinguri și rapoarte.

### P1

1. Acceptarea invitației de către un utilizator existent nu este suportată end-to-end.
2. Dezactivarea și ștergerea pot lăsa membershipuri sau referințe incoerente; nu există lifecycle explicit de plecare.
3. Ratingul barberului nu revalidează bookingul la afișare la fel de strict ca ratingul salonului.
4. Statistica de echipă poate include review-uri neaprobate.
5. Moderarea `barber_review_reports` este incompletă față de cea a salonului.
6. Unele listări încarcă/agregă în memorie și vor deveni costisitoare la volum de marketplace.

### P2

1. Filtrele de director sunt deduse euristic din numele serviciilor, nu dintr-o taxonomie.
2. Nu există paginare, search text, geo sau sortare controlată.
3. Slugul barberului este local tenantului; UUID-ul este stabil tehnic, dar slab ca identitate publică.
4. Galeria este la salon, nu la profesionist.
5. Starea `active` amestecă activitatea operațională, publicarea profilului și eligibilitatea pentru booking.

## 11. Recomandări tehnice preliminare

1. Introduceți mai întâi o entitate `professionals` **aditivă**, fără rescrierea imediată a `barbers`.
2. Tratați `barbers` temporar ca asignare operațională la tenant și adăugați `professional_id`.
3. Păstrați bookingurile existente pe `barber_id`; adăugați snapshoturi și/sau `professional_id` pentru continuitatea reputației.
4. Separați trei stări: profil publicat, apartenență activă la salon și booking activ.
5. Separați datele globale controlate de profesionist de datele locale controlate de salon: bio/portofoliu versus servicii/preț/program la locație.
6. Faceți invitația capabilă să lege un cont existent după autentificare și confirmare explicită, nu prin crearea altui cont.
7. Păstrați seat billing per tenant/location inițial; evitați schimbarea simultană a identității și facturării.
8. Migrați ratingurile către `professional_id`, păstrând `tenant_id`, `barber_id` și bookingul ca proveniență istorică.
9. Folosiți un agregat/search view paginat pentru marketplace; evitați încărcarea tuturor recenziilor și agregarea în aplicație.
10. Introduceți identitatea client opțional și guest-first; revendicarea istoricului numai după verificare.
11. Pentru recenzii publice fără booking, afișați agregate și etichete distincte și nu diluați marcajul „vizită verificată”.
12. Adăugați teste de autorizare pe matricea user × tenant × professional × location înainte de activarea multi-salon.

## 12. Întrebări și decizii de business

1. Cine deține profilul profesional: persoana, salonul care l-a creat sau Frizeo?
2. Poate salonul modifica bio/portofoliu global sau numai informațiile locale?
3. Reputația aparține persoanei permanent, chiar după plecare? Salonul păstrează dreptul de a răspunde la recenzia vizitei istorice?
4. Un profesionist poate fi activ simultan la mai multe locații și cine controlează calendarul comun?
5. Cum se facturează: seat per salon, abonament per profesionist, comision per booking sau combinație?
6. Ce înseamnă „profil verificat” și ce documente/proces sunt acceptate?
7. Profilurile fără booking activ sunt gratuite, indexabile și contactabile direct?
8. Marketplace-ul va include numai saloane sau și independenți la domiciliu/mobili?
9. Ce criterii determină rankingul și ce elemente pot fi sponsorizate?
10. Clienții au cont opțional sau obligatoriu pentru favorite/istoric/review public?
11. Cum se tratează programările istorice când clientul își revendică ulterior contul?
12. Se acceptă recenzii fără booking Frizeo? Ce dovadă minimă și ce termen de contestare se aplică?
13. Ratingul public combină sursele sau arată separat verificat versus neverificat?
14. Ce date sunt portabile la transfer: profil, portofoliu, followers/favorite, review-uri, servicii sau doar reputația?
15. Ce se întâmplă cu URL-ul și SEO când profesionistul își schimbă numele ori salonul?

## 13. Inventarul fișierelor și funcțiilor analizate

### Arhitectură și auth

- `package.json`; `next.config.ts`; `proxy.ts`
- `lib/auth/getAdminSession.ts::getAdminSession`
- `lib/auth/requireTenantAccess.ts::requireTenantAccess`
- `app/api/auth/signup/route.ts::POST`
- `app/admin/components/adminNav.ts`

### Frizeri, membership și billing

- `app/api/barbers/invite/route.ts::POST`
- `app/api/barbers/accept-invite/route.ts::POST`
- `app/api/barbers/toggle/route.ts::POST`
- `app/api/barbers/delete/route.ts::POST`
- `app/api/barbers/owner-role/route.ts::POST`
- `app/admin/profile/page.tsx`; `app/admin/barbers/page.tsx`
- `lib/limits/checkBarberLimit.ts::getBarberLimitState`
- `lib/billing/plans.ts::planAllowsBarberInvites`

### Public, director și SEO

- `app/(marketing)/frizerii/page.tsx`
- `app/(marketing)/frizerii/[city]/page.tsx`
- `app/(marketing)/frizerii/DirectorySalonBrowser.tsx::DirectorySalonBrowser`
- `lib/seo/directorySalons.ts::listDirectorySalons`, `attachDirectoryRatings`
- `app/booking/salon/[slug]/page.tsx`
- `app/booking/salon/[slug]/[barberSlug]/page.tsx`
- `app/booking/[barberId]/page.tsx`
- `lib/slugs/slugRedirects.ts`
- `app/sitemap.ts`; `lib/seo/salonSeo.ts`; `lib/seo/salonJsonLd.ts`; `lib/seo/barberBookingJsonLd.ts`

### Booking

- `app/api/slots/route.ts::GET`
- `app/api/bookings/hold/route.ts::POST`
- `app/api/bookings/create/route.ts::POST`
- `lib/bookings/reservePendingHold.ts`
- `lib/barbers/requireActiveBarberForBooking.ts`
- `lib/barber-access/server.ts::checkBarberBookingAccess`

### Recenzii

- `app/api/reviews/create/route.ts::POST`
- `app/review/[token]/page.tsx`
- `lib/reviews/eligibility.ts::canClientLeaveReview`
- `lib/reviews/reviewSubject.ts::resolveReviewSubjectKey`, `evaluateReviewRequest`
- `lib/reviews/reviewPolicy.ts::decideReviewRequest`
- `lib/reviews/reviewInvites.ts::processAutomaticReviewInvites`
- `lib/reviews/salonReviews.ts::getSalonReviewSummary`
- `lib/reviews/barberReviews.ts::getBarberReviewSummary`
- `lib/reviews/salonReviewModeration.ts`
- `app/admin/reviews/page.tsx`; `app/admin/my-reviews/page.tsx`; `app/admin/review-reports/page.tsx`

### Migrări SQL principale

- `20260620_baseline_schema.sql`
- `20260626_rls_hardening.sql`
- `20260702_supabase_linter_fixes.sql`
- `20260707_tenant_security_hardening.sql`
- `20260726_rls_legacy_cleanup_and_rpc.sql`
- `20260816180000_booking_overlap_concurrency.sql`
- `20260905120000_barber_slug_unique_per_tenant.sql`
- `20260914180000_account_deletion_requests.sql`
- `20260915140000_barber_service_delete_keeps_bookings.sql`
- `20261025120836_salon_review_replies_and_reports.sql`
- `20261209160000_salon_review_invites.sql`
- `20261209161650_salon_review_policy.sql`
- `20261211120000_barber_reviews.sql`

## 14. Concluzie

Frizeo nu pornește de la zero: are infrastructura de booking, pagini publice, reputație verificată, SEO, multi-tenancy și billing necesare unui marketplace. Blocajul nu este interfața, ci modelul de identitate. În forma actuală, „frizerul” este o resursă a salonului; pentru un marketplace trebuie să devină o persoană profesională permanentă, care poate avea una sau mai multe asignări la saloane și poate păstra o reputație cu proveniență verificabilă.

O migrare aditivă, cu compatibilitate pentru `barber_id` și tenanturile existente, este mai sigură decât o rescriere. Cea mai importantă decizie înainte de implementare este contractul de ownership dintre profesionist, salon și platformă; acesta determină schema, permisiunile, transferul, recenziile, URL-urile și monetizarea.
