# WHATSAPP ARCHITECTURE

Pilot pentru Demo Barber Salon, slug demo-barber-salon. Un WABA și un număr principal per tenant. Ownerul inițiază o sesiune de trei minute consumată atomic. Serverul verifică numărul autorizat și apartenența la WABA. Tokenul este criptat AES-GCM cu tenant și expeditor în context. RLS fără acces direct pentru clienți.
Selecția planNotice și verificarea prepareSender provin din codex/phase6-commercial. Nu importa restul branchului fără reconcilierea catalogului și a paginii Notificări. Rezervă extinderea la barber_id prin tabel separat de expeditori înainte de al doilea număr.
Implementarea este manuală. Lipsesc scheduler, revocare și rotație din UI, Super Admin, reconciliere automată și validare reală. Nu activa în producție.
