-- Frizeo 3.0 email copy. Updates system templates and lifecycle hints.
-- Does not send campaigns, does not change sent history, and does not touch salon templates.

BEGIN;

ALTER TABLE public.marketing_email_templates
  DISABLE TRIGGER protect_system_marketing_template;

UPDATE public.marketing_email_templates SET
  subject = 'Contul tău Frizeo este pregătit',
  preview_text = 'Programări nelimitate. Verifică programul și serviciile, apoi distribuie linkul.',
  heading = 'Frizeo este gata pentru tine.',
  body_text = E'Contul tău Frizeo este pregătit pentru programări.\n\nConturile noi încep pe Free, fără trial automat. Programările sunt nelimitate.\n\nProgramul și serviciile sunt deja configurate. Verifică-le și, dacă vrei, editează-le. Apoi distribuie linkul de programări clienților.',
  footer_text = 'Frizeo · programări gratuite și nelimitate.'
WHERE template_key = 'welcome_ready' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  footer_text = 'Frizeo · programări gratuite și nelimitate.'
WHERE template_key IN (
  'setup_help_day5',
  'zero_bookings_activation',
  'zero_bookings_survey',
  'at_risk_ask_problem',
  'winback_last'
) AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  body_text = E'Salut, {{first_name}}!\n\nNu îți mai trimitem mesaje de activare după acesta.\n\nDacă ai 10 secunde, spune-ne de ce nu ai folosit încă Frizeo: nu am avut timp / clienții rezervă altfel / e complicat / nu e pentru mine.\n\nContul rămâne activ. Pe Free poți continua cu programări nelimitate.'
WHERE template_key = 'zero_bookings_survey' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  body_text = E'Salut, {{first_name}}!\n\nAi folosit Frizeo, apoi agenda s-a oprit. Dacă e o problemă tehnică, un client sau timpul tău, răspunde aici — fără presiune.\n\nPoți continua oricând pe Free, cu programări nelimitate.'
WHERE template_key = 'at_risk_ask_problem' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  body_text = E'Salut, {{first_name}}!\n\nAcesta e ultimul mesaj de revenire.\n\nDacă vrei să reiei programările, dashboard-ul e neschimbat. Pe Free poți continua cu programări nelimitate.\n\nSpor la treabă când ești gata.'
WHERE template_key = 'winback_last' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Invită echipa',
  body_text = E'Salut, {{first_name}}!\n\nPoți invita colegii în Frizeo din pagina Frizeri:\n{{barbers_url}}\n\nPe oferta nouă, Free include până la 5 frizeri. Pro include primul frizer, apoi 39 lei pentru fiecare frizer în plus. Abonații existenți își păstrează locurile contractate.\n\nFiecare frizer:\n• își administrează programul și zilele libere\n• își setează serviciile\n• are un link propriu de booking, pe lângă pagina salonului\n\nTu vezi tot salonul. Ei își văd programul.\n\nInvitațiile se trimit cu nume și email, tot din Frizeri.'
WHERE template_key = 'invite_team' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Beneficii Pro',
  subject = 'Ce primești în plus cu Pro',
  preview_text = 'Free rămâne cu programări nelimitate. Pro adaugă uneltele pentru echipă.',
  heading = 'Pro este opțional',
  body_text = E'Salut, {{first_name}}!\n\nPe Free ai deja programări nelimitate. Dacă vrei Marketing AI, Asistent AI, Frizeo Email, statistici avansate și automatizări, Pro pornește de la 69 lei pe lună, cu primul frizer inclus, apoi 39 lei pentru fiecare frizer în plus.\n\nUpgrade-ul are sens doar dacă folosești aceste unelte. SMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.',
  cta_text = 'Vezi planurile',
  footer_text = 'Frizeo · Free include programări nelimitate.'
WHERE template_key = 'free_plan_limit_hint' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  subject = 'Frizeo este activ. Mulțumim!',
  preview_text = 'Programările continuă. Beneficiile contractate rămân ale tale.',
  body_text = E'Abonamentul tău este activ, iar pagina de programări continuă să fie disponibilă clienților.\n\nPoți administra programul, serviciile, frizerii și programările direct din dashboard.\n\nDacă ești pe un abonament existent, beneficiile contractate rămân neschimbate, inclusiv SMS-ul acolo unde a fost inclus. Pe oferta nouă Pro, SMS-ul și WhatsApp-ul pentru salon nu sunt încă disponibile.'
WHERE template_key = 'subscription_active' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică — folosește agenda',
  subject = 'Ai încercat să lași Frizeo să gestioneze programările?',
  preview_text = 'Folosește perioada rămasă din abonamentul tău de test într-o zi normală de lucru.',
  heading = 'Cel mai bun test este să-l folosești cu clienți reali.',
  body_text = E'Perioada de test rămasă pe abonamentul tău este cea mai utilă când Frizeo intră în rutina normală.\n\nTrimite linkul câtorva clienți și lasă-i să își aleagă singuri programarea.\n\nConturile noi încep pe Free, fără trial automat. Programările pe Free sunt nelimitate.'
WHERE template_key = 'trial_use_it' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică — 7 zile',
  subject = 'Mai ai 7 zile din perioada de test',
  preview_text = 'Folosește zilele rămase pentru programări cu clienții tăi.',
  heading = 'Mai ai o săptămână din perioada de test.',
  body_text = E'Perioada de test rămasă pe abonamentul tău se apropie de final.\n\nDacă încă nu ai distribuit linkul de programări, acum poți vedea cum funcționează într-o săptămână normală.\n\nDupă această perioadă poți continua pe Free, cu programări nelimitate.'
WHERE template_key = 'trial_7_days' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică — 3 zile',
  subject = 'Perioada de test se încheie în 3 zile',
  preview_text = 'După perioada de test poți continua pe Free, cu programări nelimitate.',
  heading = 'Mai sunt 3 zile.',
  body_text = E'Perioada de test rămasă pe abonamentul tău se încheie în curând.\n\nNu pierzi contul. După această perioadă treci pe Free, cu programări nelimitate. Dacă vrei uneltele Pro, le poți alege din pagina de prețuri: 69 lei pe lună, apoi 39 lei pentru fiecare frizer în plus.'
WHERE template_key = 'trial_3_days' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică — ultima zi',
  subject = 'Ultima zi din perioada de test',
  preview_text = 'Contul rămâne activ pe Free, cu programări nelimitate.',
  heading = 'Perioada de test se încheie astăzi.',
  body_text = E'Astăzi se încheie perioada de test rămasă pe abonamentul tău.\n\nContul, programul și pagina de programări rămân. De mâine poți continua pe Free, cu programări nelimitate. Pro rămâne opțional.'
WHERE template_key = 'trial_last_day' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică, fără programări',
  subject = 'Perioada de test se încheie. Poți continua gratuit.',
  preview_text = 'Nu pierzi accesul. Free include programări nelimitate.',
  body_text = E'Salut, {{first_name}}!\n\nPerioada de test se apropie de final, dar nu am văzut programări în Frizeo.\n\nDupă această perioadă nu rămâi fără aplicație: treci pe Free, cu programări nelimitate.\n\nDacă ceva te-a blocat, răspunde cu motivul. Dacă nu e momentul, e ok.',
  footer_text = 'Frizeo · Free include programări nelimitate.'
WHERE template_key = 'trial_ending_unactivated' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  name = 'Perioadă de test istorică încheiată',
  subject = 'Perioada de test s-a încheiat. Continui pe Free.',
  preview_text = 'Nu pierzi accesul. Trecerea pe Free este automată.',
  heading = 'Contul rămâne activ pe Free',
  body_text = E'Salut, {{first_name}}!\n\nPerioada de test s-a încheiat. Nu îți închidem contul.\n\nDe azi ești pe Free: poți continua cu programări nelimitate.\n\nDacă vrei Marketing AI, Asistent AI sau Frizeo Email, Pro pornește de la 69 lei pe lună. Până atunci, lucrezi normal.',
  cta_text = 'Deschide Frizeo'
WHERE template_key = 'trial_expired' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  body_text = E'Au trecut câteva zile de când perioada de test Frizeo s-a încheiat.\n\nDacă încă gestionezi programările prin telefon, mesaje sau agendă, contul tău este pregătit să preia din nou această parte a muncii.\n\nNu trebuie să refaci configurarea. Pe Free, programările sunt nelimitate.',
  cta_text = 'Revin în Frizeo',
  cta_url_type = 'dashboard'
WHERE template_key = 'winback_7_days' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  cta_text = 'Creează contul',
  body_text = E'Frizeo este platforma de programări creată pentru frizeri, frizerii și saloane care vor să petreacă mai puțin timp răspunzând la mesaje și mai mult timp lucrând.\n\nÎți setezi programul, serviciile și disponibilitatea, distribui linkul tău de programări, iar clienții aleg singuri ziua și ora potrivită.\n\nConturile noi încep pe Free, cu programări nelimitate.'
WHERE template_key = 'discover_frizeo' AND is_system_template = true;

UPDATE public.marketing_email_templates SET
  body_text = body_text || E'\n\nConturile noi încep pe Free, cu programări nelimitate.'
WHERE template_key IN ('self_booking', 'website_alternative', 'created_by_barber')
  AND is_system_template = true
  AND body_text NOT LIKE '%programări nelimitate%';

ALTER TABLE public.marketing_email_templates
  ENABLE TRIGGER protect_system_marketing_template;

UPDATE public.marketing_automations SET
  name = 'Beneficii Pro',
  description = 'Doar pentru conturi Free active. Free nu mai are plafon de programări.'
WHERE automation_key = 'free_plan_limit_hint';

UPDATE public.marketing_automations SET
  description = 'Confirmă trecerea pe Free cu programări nelimitate, nu pierderea accesului. Se aplică doar perioadelor de test istorice.'
WHERE automation_key = 'trial_expired';

UPDATE public.marketing_email_templates SET
  name = '[Draft F6] 1 · Frizeo 3.0 · Programări gratuite și nelimitate',
  subject = 'Programări gratuite și nelimitate pe Free',
  preview_text = 'Distribuie linkul, apari în marketplace și cere recenzii.',
  heading = 'Free rămâne gratuit, fără plafon de programări',
  body_text = E'Pe Free ai programări gratuite și nelimitate, până la 5 frizeri. Clienții aleg serviciul și ora, iar tu vezi totul în agendă.\n\nPoți apărea în marketplace și poți cere recenzii. Reminder-ele merg pe email. SMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.',
  cta_text = 'Vezi prețurile',
  cta_url = null,
  cta_url_type = 'plans',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_1' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  name = '[Draft F6] 2 · Ce alegi pentru salonul tău, Free sau Pro?',
  subject = 'Ce alegi pentru salonul tău, Free sau Pro?',
  preview_text = 'Free are programări nelimitate. Pro pornește de la 69 lei pe lună.',
  heading = 'Free sau Pro',
  body_text = E'Free include până la 5 frizeri și programări nelimitate. Pro pornește de la 69 lei pe lună, cu primul frizer inclus, apoi 39 lei pentru fiecare frizer în plus.\n\nPro adaugă Marketing AI, Asistent AI, Frizeo Email, statistici avansate și automatizări. SMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.',
  cta_text = 'Vezi prețurile',
  cta_url_type = 'plans',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_2' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  name = '[Draft F6] 3 · Beneficiile abonaților existenți',
  subject = 'Frizeo 3.0 pentru salonul tău abonat',
  preview_text = 'Beneficiile contractate rămân. Marketplace-ul și recenziile sunt disponibile.',
  heading = 'Beneficiile contractate rămân ale tale',
  body_text = E'Frizeo 3.0 adaugă marketplace și recenzii. Abonamentul tău actual își păstrează beneficiile contractate, inclusiv SMS-ul acolo unde a fost inclus.\n\nPe oferta nouă, SMS-ul și WhatsApp-ul pentru salon nu sunt încă disponibile.',
  cta_text = 'Vezi prețurile',
  cta_url_type = 'plans',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_3' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  name = '[Draft F6] 4 · Saloane inactive',
  subject = 'Revino în Frizeo. Agenda te așteaptă',
  preview_text = 'Programări nelimitate, marketplace și recenzii.',
  heading = 'Poți relua programările de unde ai rămas',
  body_text = E'Contul și configurarea rămân ale tale. Poți redistribui linkul, poți apărea în marketplace și poți cere recenzii. Pe Free, programările sunt gratuite și nelimitate.',
  cta_text = 'Revino în Frizeo',
  cta_url_type = 'dashboard',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_4' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  body_text = E'Adaugă un serviciu cu durată și preț, apoi stabilește programul de lucru. Verifică în previzualizare ce va vedea primul client. Pe Free, programările sunt nelimitate.',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_5' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_6' AND is_system_template = false;

UPDATE public.marketing_email_templates SET
  body_text = E'Compară activitatea frizerilor în rapoartele individuale și pregătește texte pentru promovarea salonului cu Marketing AI. Pro pornește de la 69 lei pe lună, apoi 39 lei pentru fiecare frizer în plus. Cotele lunare sunt comune întregului salon. SMS-ul și WhatsApp-ul pentru salon nu sunt disponibile pe oferta nouă.',
  cta_text = 'Vezi prețurile',
  cta_url_type = 'plans',
  footer_text = 'Echipa Frizeo'
WHERE template_key = 'phase6_launch_7' AND is_system_template = false;

INSERT INTO public.marketing_segments (segment_key, name, description, category, definition, is_system_segment)
SELECT
  'frizeo3_launch_free',
  'Lansare Frizeo 3.0 · Free activi',
  'Utilizatori Free care nu sunt inactivi de 14 zile. Draft de lansare, fără trimitere.',
  'custom',
  '{"version":1,"logic":"AND","conditions":[{"field":"account_status","operator":"equals","value":"registered"},{"field":"is_paid","operator":"no"},{"field":"subscription_plan","operator":"equals","value":"free"},{"field":"activity_status","operator":"in","value":["recently_active","between_7_and_14_days","unknown"]}]}'::jsonb,
  false
WHERE NOT EXISTS (
  SELECT 1 FROM public.marketing_segments
  WHERE segment_key = 'frizeo3_launch_free' AND deleted_at IS NULL
);

CREATE OR REPLACE FUNCTION public.compute_tenant_lifecycle_snapshot(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_onboarding boolean := false;
  v_recorded integer := 0;
  v_completed integer := 0;
  v_online integer := 0;
  v_manual integer := 0;
  v_last7 integer := 0;
  v_last30 integer := 0;
  v_monthly integer := 0;
  v_first_booking timestamptz;
  v_first_online timestamptz;
  v_last_booking timestamptz;
  v_last_activity timestamptz;
  v_google boolean := false;
  v_barbers integer := 0;
  v_seats boolean := false;
  v_subscription public.subscriptions%ROWTYPE;
  v_is_paid boolean := false;
  v_is_trialing boolean := false;
  v_trial_expired boolean := false;
  v_trial_ends_in integer;
  v_idle_activity numeric;
  v_idle_booking numeric;
  v_idle numeric;
  v_today date := timezone('Europe/Bucharest', now())::date;
  v_month_start date := date_trunc('month', timezone('Europe/Bucharest', now()))::date;
  v_stage text;
  v_nba text;
  v_owner uuid;
BEGIN
  IF p_tenant_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'skip_reason', 'no_tenant');
  END IF;

  v_onboarding := public.is_tenant_onboarding_complete(p_tenant_id);
  v_google := public.is_tenant_google_calendar_connected(p_tenant_id);
  v_seats := public.tenant_has_barber_seats_available(p_tenant_id);

  SELECT count(*)::integer INTO v_barbers
  FROM public.barbers barber
  WHERE barber.tenant_id = p_tenant_id
    AND barber.active = true;

  SELECT
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending'))::integer,
    count(*) FILTER (WHERE booking.status = 'confirmed' AND booking.date < v_today)::integer,
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND public.is_booking_created_online(booking.created_via, booking.expires_at))::integer,
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND NOT public.is_booking_created_online(booking.created_via, booking.expires_at))::integer,
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND booking.created_at >= now() - interval '7 days')::integer,
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND booking.created_at >= now() - interval '30 days')::integer,
    count(*) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND booking.date >= v_month_start)::integer,
    min(booking.created_at) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending')),
    min(booking.created_at) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending') AND public.is_booking_created_online(booking.created_via, booking.expires_at)),
    max(booking.created_at) FILTER (WHERE booking.status NOT IN ('cancelled', 'pending'))
  INTO
    v_recorded, v_completed, v_online, v_manual,
    v_last7, v_last30, v_monthly,
    v_first_booking, v_first_online, v_last_booking
  FROM public.bookings booking
  WHERE booking.tenant_id = p_tenant_id;

  SELECT tenant_user.user_id INTO v_owner
  FROM public.tenant_users tenant_user
  WHERE tenant_user.tenant_id = p_tenant_id
  ORDER BY tenant_user.created_at ASC NULLS LAST
  LIMIT 1;

  v_last_activity := v_last_booking;
  IF v_owner IS NOT NULL THEN
    SELECT GREATEST(
      coalesce(v_last_activity, '-infinity'::timestamptz),
      coalesce(auth_user.last_sign_in_at, '-infinity'::timestamptz),
      coalesce(auth_user.created_at, '-infinity'::timestamptz)
    )
    INTO v_last_activity
    FROM auth.users auth_user
    WHERE auth_user.id = v_owner;
    IF v_last_activity = '-infinity'::timestamptz THEN
      v_last_activity := NULL;
    END IF;
  END IF;

  SELECT * INTO v_subscription
  FROM public.subscriptions subscription
  WHERE subscription.tenant_id = p_tenant_id
  ORDER BY subscription.created_at DESC NULLS LAST
  LIMIT 1;

  v_is_paid := coalesce(
    v_subscription.status = 'active'
    AND v_subscription.stripe_subscription_id IS NOT NULL,
    false
  );
  v_is_trialing := coalesce(v_subscription.status = 'trialing', false)
    AND v_subscription.trial_ends_at IS NOT NULL
    AND NOT v_is_paid;
  v_trial_expired := (NOT v_is_paid)
    AND v_subscription.trial_ends_at IS NOT NULL
    AND public.marketing_bucharest_date(v_subscription.trial_ends_at) < v_today;
  IF v_subscription.trial_ends_at IS NOT NULL THEN
    v_trial_ends_in := (
      public.marketing_bucharest_date(v_subscription.trial_ends_at) - v_today
    );
  END IF;

  v_idle_activity := CASE
    WHEN v_last_activity IS NULL THEN NULL
    ELSE extract(epoch FROM (now() - v_last_activity)) / 86400.0
  END;
  v_idle_booking := CASE
    WHEN v_last_booking IS NULL THEN NULL
    ELSE extract(epoch FROM (now() - v_last_booking)) / 86400.0
  END;
  v_idle := LEAST(
    coalesce(v_idle_activity, 1e9),
    coalesce(v_idle_booking, 1e9)
  );

  IF v_is_paid THEN
    v_stage := 'subscribed';
  ELSIF v_recorded > 0 AND v_idle >= 45 THEN
    v_stage := 'churned_or_dormant';
  ELSIF v_recorded >= 2 AND v_idle >= 14 THEN
    v_stage := 'at_risk';
  ELSIF v_is_trialing AND v_trial_ends_in IS NOT NULL
        AND v_trial_ends_in >= 0 AND v_trial_ends_in <= 7 THEN
    v_stage := 'trial_ending';
  ELSIF v_trial_expired AND v_recorded > 0 THEN
    v_stage := 'free_active';
  ELSIF NOT v_onboarding THEN
    v_stage := 'signup_incomplete';
  ELSIF v_recorded <= 0 THEN
    v_stage := 'setup_complete_zero_bookings';
  ELSIF v_online <= 0 THEN
    v_stage := 'manual_booking_only';
  ELSIF v_recorded >= 10 AND v_idle < 14 THEN
    v_stage := 'active';
  ELSIF v_recorded BETWEEN 2 AND 9 THEN
    v_stage := 'building_habit';
  ELSE
    v_stage := 'first_online_booking';
  END IF;

  v_nba := CASE v_stage
    WHEN 'signup_incomplete' THEN 'complete_onboarding'
    WHEN 'setup_complete_zero_bookings' THEN 'add_first_manual_booking'
    WHEN 'manual_booking_only' THEN 'share_booking_link'
    WHEN 'first_online_booking' THEN
      CASE
        WHEN v_recorded >= 2 AND NOT v_google THEN 'connect_google_calendar'
        ELSE 'google_visibility'
      END
    WHEN 'building_habit' THEN
      CASE
        WHEN v_barbers >= 2 AND v_seats THEN 'invite_team'
        WHEN v_recorded >= 2 AND NOT v_google THEN 'connect_google_calendar'
        WHEN v_completed >= 10 THEN 'request_review'
        ELSE 'none'
      END
    WHEN 'active' THEN
      CASE
        WHEN v_completed >= 10 THEN 'request_review'
        ELSE 'analyze_upgrade'
      END
    WHEN 'at_risk' THEN 'return_to_app'
    WHEN 'trial_ending' THEN
      CASE
        WHEN v_recorded <= 0 THEN 'ask_problem'
        ELSE 'continue_on_free'
      END
    WHEN 'free_active' THEN 'analyze_upgrade'
    WHEN 'churned_or_dormant' THEN 'return_to_app'
    ELSE 'none'
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'tenant_id', p_tenant_id,
    'stage', v_stage,
    'next_best_action', v_nba,
    'onboarding_complete', v_onboarding,
    'recorded_bookings', v_recorded,
    'completed_bookings', v_completed,
    'online_bookings', v_online,
    'manual_bookings', v_manual,
    'bookings_last_7d', v_last7,
    'bookings_last_30d', v_last30,
    'monthly_bookings', v_monthly,
    'first_booking_at', v_first_booking,
    'first_online_booking_at', v_first_online,
    'last_booking_at', v_last_booking,
    'last_activity_at', v_last_activity,
    'google_calendar_connected', v_google,
    'active_barber_count', v_barbers,
    'has_barber_seats_available', v_seats,
    'is_paid', v_is_paid,
    'is_trialing', v_is_trialing,
    'trial_expired', v_trial_expired,
    'trial_ends_in_days', v_trial_ends_in
  );
END;
$$;

REVOKE ALL ON FUNCTION public.compute_tenant_lifecycle_snapshot(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compute_tenant_lifecycle_snapshot(uuid)
  TO service_role, authenticated;

COMMIT;
