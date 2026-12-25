# META APP REVIEW

Frizeo Messaging 2739556096489113. Business Verification raportată finalizată de owner. Verifică separat în dashboard Tech Provider, Access Verification și Advanced Access pentru accesul la saloane terțe. Testează înainte de aprobare cu rol Meta autorizat și active de test eligibile. Nu presupune că evaluatorul are acces la acestea.
- whatsapp_business_messaging — POST /{phone-id}/messages, dovadă în telefon și webhook. Advanced Access pentru clienți externi.
- whatsapp_business_management — GET /{waba}/phone_numbers și /message_templates, POST /{waba}/subscribed_apps. Advanced Access pentru active externe.
- business_management — colecția Embedded Signup menționează Advanced Access. Verifică cerința configurației curente. Niciun endpoint de portofoliu în pilot. Nu solicita pe baza unui apel artificial.
- public_profile — nu există utilizare de profil sau /me în pilot. Nu cere acces suplimentar.
Verifică politica de confidențialitate, ștergerea datelor, domeniul și instrucțiunile de acces. Creează acces temporar Owner fără Super Admin numai după izolarea datelor demonstrative. Furnizează credențialele în formularul securizat. Testează din sesiune curată și revocă după review.

## Reviewer copy — use only after successful validation
Frizeo uses whatsapp_business_management to verify the phone number authorized by the salon owner, subscribe the app to its business account and retrieve transactional template approval statuses.
Frizeo uses whatsapp_business_messaging to deliver appointment notifications from the salon's own number to customers who explicitly opt in.
Sign in at https://staging.frizeo.ro with the supplied test owner account. Open /admin/notifications. Follow the attached recording using the authorized test assets. Never enter a personal phone number. Use https://staging.frizeo.ro/login and https://staging.frizeo.ro/booking/salon/demo-barber-salon. Use the supplied test recipient, Frizeo QA as the name and no email. Select the WhatsApp checkbox. Check the latest messages in /admin/notifications. Other event types currently require manual dispatch.

Verifică accesul din afara echipei Vercel. Dacă Deployment Protection blochează testul, acordă acces punctual autorizat. Nu dezactiva protecția globală. Nu trimite aplicația până la validarea contului dedicat, rolului Meta, activelor și livrării.
