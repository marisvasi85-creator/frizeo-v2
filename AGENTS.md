# Frizeo — Ghid pentru agenți și contributori

Acest fișier este sursa comună de reguli pentru Cursor și Codex. Nu copiați documentația lungă în reguli permanente.

## Start de sesiune

1. Citiți `PROJECT_CONTEXT.md` și `CURRENT_TASKS.md`.
2. Confirmați branch-ul, `git status` și PR-ul task-ului.
3. Deschideți numai documentul detaliat de care task-ul are nevoie.

Surse detaliate, când task-ul le cere:

- `docs/marketplace/MASTER_PLAN.md` — direcția de produs și arhitectura;
- `docs/marketplace/DECISIONS_LOG.md` — ce este aprobat, propus sau deschis;
- `docs/marketplace/IMPLEMENTATION_STATUS.md` — starea demonstrată și blocajele;
- `docs/marketplace/IMPLEMENTATION_ROADMAP.md` — ordinea de implementare și gates;
- `docs/marketplace/FRIZEO_CURRENT_STATE_AUDIT.md` — arhitectura și produsul existent;
- `docs/marketplace/FRIZEO_PRICING_AND_CREDITS_AUDIT.md` — billing, costuri și credits;
- documentele Payments & Deposits numai pentru modulul Stripe Connect.

`DECISIONS_LOG.md` are prioritate pentru statutul comercial. O propunere sau recomandare nu este cerință aprobată. Nu încărcați toate documentele la fiecare conversație.

## Tokeni și context

- Citiți numai fișierele relevante task-ului curent.
- Reutilizați implementările, migrările și documentele existente.
- Rulați teste țintite; nu săriți verificările cerute de risc sau de task.
- Nu porniți subagenți paraleli fără un motiv concret.
- Rapoartele rămân scurte: ce s-a schimbat, ce s-a verificat, ce a rămas neverificat.

## Cursor și Codex

- GitHub este sursa de adevăr.
- Fiecare task independent folosește un branch distinct. Nu editați branch-ul deschis al altui agent.
- La final, actualizați `CURRENT_TASKS.md`.
- Actualizați `docs/marketplace/DECISIONS_LOG.md` numai pentru o decizie nouă.
- Fără merge automat. Prezentați PR-ul și așteptați.
- Nu modificați Production, Production Supabase sau Stripe Live fără aprobare explicită.

## Reguli Frizeo 3.0

- Bookingul de bază este gratuit și nelimitat; protecțiile de disponibilitate, concurență, tenant și anti-abuz rămân.
- Salonul (`tenant_id`) deține abonamentul, entitlements și soldurile.
- Entitlementul controlează accesul; ledgerul/cota controlează consumul.
- WhatsApp, SMS și Marketing AI au solduri distincte.
- Beneficiile contractate ale abonaților existenți se păstrează prin cohorte legacy explicite.
- Meta, TikTok și Google Business sunt proiect separat. Nu faceți merge general din staging și nu modificați aceste integrări ca efect secundar.
- Stripe Connect, avansurile și plățile clientului sunt un modul ulterior separat de Stripe Billing și consumabile.
- Nu activați funcții Frizeo 3.0 în production fără gate și aprobare explicită.

## Branch-uri și reconciliere

- Porniți schimbările noi din baza indicată în roadmap/status.
- Nu presupuneți că prezența codului pe staging înseamnă că migrarea, env, webhookul sau schedulerul sunt active.
- Portați selectiv componentele staging după review; nu cherry-pick-uiți migrări agregate fără a separa dependențele.
- Păstrați modificările locale nelegate de task și nu includeți directoare neversionate fără confirmare.

## Bază de date și Supabase

- Folosiți migrări noi, additive; nu modificați migrări istorice aplicate.
- Aplicați modelul expand–migrate–contract și backfilluri idempotente/relansabile.
- Toate obiectele tenant-scoped au RLS și teste negative cross-tenant.
- Indexați coloanele folosite de politici și filtre; evitați evaluări RLS per-row când pot fi inițializate o singură dată.
- Funcțiile `security definer`, dacă sunt necesare, au `search_path` fix și privilegii minime.
- Verificați migration history și starea runtime în dashboard/CLI înainte de orice aplicare.
- Nu expuneți service-role keys, JWT secrets, webhook secrets sau valori de env în loguri/documentație.

Documentație oficială:

- Supabase Database: <https://supabase.com/docs/guides/database>
- Supabase migrations: <https://supabase.com/docs/guides/deployment/database-migrations>
- Supabase Row Level Security: <https://supabase.com/docs/guides/database/postgres/row-level-security>
- Supabase backups: <https://supabase.com/docs/guides/platform/backups>
- Supabase changelog: <https://supabase.com/changelog>

## Next.js și deploy

- Verificați comportamentul server/client și route handlers în documentația versiunii instalate.
- Cronurile și webhookurile se autentifică în handler; excluderea din middleware nu este autentificare.
- Pentru cronuri noi preferați `Authorization: Bearer` în locul secretelor în query string, pentru a reduce expunerea în loguri.
- Staging background jobs rămân implicit off până la o verificare QA explicită.

Documentație oficială:

- Next.js App Router: <https://nextjs.org/docs/app>
- Next.js Route Handlers: <https://nextjs.org/docs/app/getting-started/route-handlers>
- Vercel Cron Jobs: <https://vercel.com/docs/cron-jobs>
- Vercel environment variables: <https://vercel.com/docs/environment-variables>

## Stripe

- Separați Stripe Billing/top-ups de Stripe Connect și plățile clientului.
- Verificați semnătura webhook pe payloadul brut, procesați idempotent și suportați duplicate/out-of-order.
- Nu folosiți redirectul clientului drept confirmare financiară.
- Nu modificați produse, prețuri, webhookuri sau chei Live fără autorizare explicită.
- Orice dezvoltare Connect începe numai pe staging și Test Mode.

Documentație oficială:

- Stripe Billing: <https://docs.stripe.com/billing>
- Stripe webhooks: <https://docs.stripe.com/webhooks>
- Stripe idempotent requests: <https://docs.stripe.com/api/idempotent_requests>
- Stripe testing: <https://docs.stripe.com/testing>
- Stripe Connect: <https://docs.stripe.com/connect>
- Stripe Connect charge types: <https://docs.stripe.com/connect/charges>

## Email, AI și integrări

- Tarifele și limitele furnizorilor sunt date versionate cu sursă și dată; nu inventați costuri.
- Înregistrați usage/cost per tenant și capabilitate fără a salva prompturi sau date personale inutil.
- Tokenurile OAuth au criptare, scopes minime, rotație/revocare și politici de retenție.
- Consultați documentația oficială curentă înainte de schimbări, deoarece API-urile și prețurile se modifică.

Documentație oficială:

- Resend: <https://resend.com/docs>
- OpenAI API: <https://developers.openai.com/api/docs>
- Gemini API: <https://ai.google.dev/gemini-api/docs>
- Meta Graph API: <https://developers.facebook.com/docs/graph-api/>
- WhatsApp Cloud API: <https://developers.facebook.com/docs/whatsapp/cloud-api/>
- TikTok for Developers: <https://developers.tiktok.com/>
- Google Business Profile APIs: <https://developers.google.com/my-business/>

## Verificare înainte de livrare

- confirmați fișierele și branch-ul schimbat;
- rulați numai verificările proporționale riscului și scope-ului;
- verificați că nicio valoare secretă nu apare în diff;
- documentați ce este demonstrat, ce este presupus și ce necesită dashboard/runtime;
- raportați explicit dacă production, Stripe Live sau baza de date au rămas neschimbate;
- actualizați `CURRENT_TASKS.md` cu branch, PR, blocaje și următorul pas.
