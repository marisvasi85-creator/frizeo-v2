# Filmarea pilotului Meta · Demo Barber

Înregistrează două fișiere la 1920 × 1080 cu subtitrări în engleză. Folosește date fictive, o fereastră decupată și notificări dezactivate. Nu filma autentificarea, tokenuri, identificatori de sesiune, bara laterală WhatsApp, conversații private ori numere complete. Nu depune cererea fără aprobarea administratorului.

## whatsapp_business_management.mp4

- 00–10 s. În WhatsApp Manager confirmă contul de test. „This is the WhatsApp Business test account used by Frizeo.”
- 10–35 s. Message templates → Create template → Utility, limba English (US), nume frizeo_appointment_confirmation_qa. Exemplu de corp „Your appointment at {{1}} is confirmed for {{2}} at {{3}}.” Completează exemplele Demo Barber, 15 January 2027, 10 AM. Fără oferte sau linkuri promoționale.
- 35–55 s. Arată salvarea și starea reală din listă. „This utility template confirms an appointment requested by the customer.” Nu prezenta un draft drept aprobat. Dacă operația este indisponibilă, oprește filmarea.
- 55–75 s. Arată separat verificarea din Frizeo pentru hello_world. „Frizeo checks the test sender and reads the approval status of the sample template.” Interfața Meta singură nu demonstrează folosirea API de către Frizeo. Pilotul nu sincronizează template-ul Utility creat în Manager.

Permission description — Frizeo uses whatsapp_business_management to list phone numbers for the authorized test account and verify the language and approval status of the sample template before messaging.

## whatsapp_business_messaging.mp4

- 00–15 s. Owner Demo Barber → Notificări → WhatsApp Cloud API test. „This isolated demo uses Meta’s test sender and a verified recipient. No salon phone number is connected.”
- 15–30 s. Check test sender and template. „Frizeo checks the sender and the approved hello_world template.” Oprește-te la orice eroare. Nu prezenta mesajul de la 13:22 drept probă a aplicației.
- 30–45 s. Pornește filmarea înainte de Send WhatsApp test message. Apasă o singură dată. „Frizeo sends a test template through the official WhatsApp Cloud API.” Păstrează limita de o trimitere pe 24 de ore. Acceptarea nu certifică livrarea.
- 45–70 s. Arată în WhatsApp Web numai mesajul nou și ora. „The verified recipient received the message.” Folosește subtitlul doar după recepție. Corelează în privat WAMID din aplicație cu webhookul messages. Nu simula solduri sau stări.

Permission description — Frizeo uses whatsapp_business_messaging to send an approved WhatsApp template through Cloud API to a verified test recipient. The demonstration uses Meta’s test number and does not enroll a salon, charge credits or send marketing campaigns.

## Materiale de lucru din 28 decembrie 2026

Ambele MP4 sunt montaje din capturi reale ale interfețelor cu subtitrări în engleză, fără captură continuă. Nu încărca aceste versiuni drept screencast final fără verificare. Panoul App Review solicită demonstrarea fluxului complet pentru fiecare permisiune, descrierea utilizării, apelurile API necesare și acordul privind utilizarea permisă.

- Messaging, 42 s. Verificare, trimitere unică, ID mascat și recepție în WhatsApp Web la 08:05. Detaliile corelării și limitele webhookului se află în META_APP_REVIEW.md. Nu retrimite pentru a reproduce captura fără o autorizare nouă.
- Management, 52 s. Contul de test, Utility, corpul mesajului și exemplele, previzualizarea și verificarea reală din Frizeo pentru hello_world. În editor s-a folosit English. Era disponibil doar Submit for review, fără salvare separată. Formularul este nesalvat. Nu îl depune fără aprobare. Nu pretinde că Frizeo a creat sau sincronizat acest template. Pentru demonstrația finală arată verificarea activelor în Frizeo și confirmă accesul evaluatorului cu un cont izolat.
