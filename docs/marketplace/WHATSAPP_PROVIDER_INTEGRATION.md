# WHATSAPP PROVIDER INTEGRATION

Transportul Provider primește doar evenimente tranzacționale. Implementarea directă folosește POST /{phone-id}/messages, GET /{waba}/message_templates și POST /{waba}/subscribed_apps. Verifică înregistrarea numărului în WhatsApp Manager înainte de trimitere. Nu există înregistrare automată a unui număr nou. Coexistence trebuie validat separat pe un cont WhatsApp Business App eligibil. Un număr personal nu se conectează direct. Nu migra fără acord.
Gupshup și Multi-Partner Solutions sunt opțiuni nevalidate. Confirmă eligibilitatea, proprietatea WABA, facturarea, tarifele fixe și ieșirea din contract înainte de un adaptor separat. Nicio dependență comercială în pilot.
Surse https://developers.facebook.com/documentation/business-messaging/whatsapp/overview și https://www.postman.com/meta/whatsapp-business-platform/documentation/du6gzjv/embedded-signup
