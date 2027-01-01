# WHATSAPP ARCHITECTURE

Pilot pentru Demo Barber Salon, slug demo-barber-salon. Un WABA și un număr principal per tenant. Ownerul inițiază o sesiune de trei minute consumată atomic. Serverul verifică numărul autorizat și apartenența la WABA. Tokenul este criptat AES-GCM cu tenant și expeditor în context. RLS fără acces direct pentru clienți.
Selecția planNotice și verificarea prepareSender provin din codex/phase6-commercial. PR #155 depinde de #154. Catalogul, pagina Notificări, dispatch și cloudReceipts sunt comune. Păstrăm cele patru tabele wa_pilot ca bază a integrării. Extindem prin migrări additive și păstrăm istoricul. Nu crea un al doilea ledger sau registru de acorduri. Rezervă extinderea la barber_id prin tabel separat de expeditori înainte de al doilea număr.
Confirmarea QA poate porni automat. Celelalte evenimente sunt manuale. Lipsesc scheduler, revocare și rotație din UI, Super Admin, reconciliere automată și validare reală. Nu activa în producție.
