# WHATSAPP CREDITS AND BILLING

Migrarea staging 20261225172956 folosește frizeo3_credit_reserve și frizeo3_credit_finish. Cheia include rezervarea, tipul și slotul. Limită glisantă 24 h. Livrare sau citire decontează o dată, failed eliberează, timeout rămâne incert. Verifică manual operațiunile fără wamid și evenimentele contradictorii înainte de orice reîncercare. Nu deduce costul Meta din sold.
20261225092540 phase6_pause_whatsapp blochează vânzările și ignoră promo și monthly. Demo a primit la 26 decembrie un singur lot QA de 20. Nu dezactiva triggerul. Migrarea 20261226063537 adaugă doar permisiunea restrânsă pentru postgres și protecția STOP. Nu acordă sold. Welcome Pack și Stripe rămân neschimbate. Costuri furnizor, Super Admin și reconcilierea lipsesc.

## Excepția staging

Aplică numai după verificarea proiectului fanxxytfuhnakfdzwssd, a slugului demo-barber-salon și a istoricului. Rulează mai întâi supabase/tests/wa_qa.sql cu rollback pe Demo fără conexiune sau loturi. Pentru acordarea efectivă, separat de teste, cu ieșirile oprite și exclusiv în SQL Editor staging, folosește tranzacția de mai jos. Marcajul de sesiune este o confirmare a operatorului, nu identifică singur proiectul.

```sql
begin;
set local frizeo.qa_project='fanxxytfuhnakfdzwssd';
select public.frizeo3_credit_grant('5d9862a1-fd85-46f2-9c7e-635e813e067c','whatsapp','promo','qa:demo:wa:v1',20,null);
commit;
```

Referința unică persistă după consum. Repetarea nu reface soldul. Verifică lotul și operațiile ledger, limita zilnică, allowlist E.164, WHATSAPP_SEND_ENABLED și enabled pe conexiune. Soldul rezervat scade imediat din disponibil. Livrarea finalizează rezervarea. Oprirea ieșirilor trebuie să lase webhookul funcțional. Nu activa pilotul înainte de migrare. Nu executa grantul în CI.
