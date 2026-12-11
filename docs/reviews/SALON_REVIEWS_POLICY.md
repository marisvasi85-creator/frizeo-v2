# Politica de recenzii a salonului

O recenzie activă aparține unui client confirmat și unui salon. Nu mai este câte o recenzie pentru fiecare programare. Testimonialele despre Frizeo nu intră în această politică.

## Identificare

Frizeo nu are un identificator de client la nivel de salon. Lista de acces a frizerului ține minte un telefon normalizat, pe frizer, și nu este o persoană.

Cheia se construiește din datele programării:

- Dacă există email, cheia este `email:` plus adresa, fără spații și cu litere mici.
- Dacă nu există email, cheia este `phone:` plus telefonul în forma `40` și 9 cifre, aceeași regulă ca `normalize_ro_phone`.
- Telefonul nu primește cheie dacă la salon apare și lângă un email, sau dacă același număr stă pe programări cu nume diferite. Numele nu este identificatorul; doar oprește unirea.
- Numele nu face parte din cheie.
- Scrierea emailului sau a telefonului într-un formular nu demonstrează identitatea. Actualizarea se face doar din linkul primit, legat de programare.

Dacă nu se poate forma o cheie, programarea rămâne separată. Nu este lipită de alt client.

## O recenzie activă

La un salon, o cheie are cel mult o recenzie activă. Constrângerea este în baza de date, pe `(tenant_id, subject_key)`, doar pentru rândurile active.

O recenzie ascunsă sau neaprobată rămâne recenzia activă. Clientul nu poate publica alta ca să ocolească moderarea. Poate actualiza textul și nota; starea de moderare nu se șterge.

Recenziile vechi nu se șterg. Dacă aceeași cheie are mai multe recenzii deja salvate, cea mai nouă rămâne activă, iar celelalte rămân în istoric. La o actualizare, nota și comentariul anterior se păstrează în `salon_review_revisions`.

## Solicitări

Canalele proactive sunt emailul automat, solicitarea din Programări și butonul de pe pagina de confirmare, după încheierea vizitei.

- După o recenzie activă, toate aceste canale se opresc, inclusiv invitațiile încă netrimise.
- Pagina de confirmare a unei vizite următoare nu mai arată solicitarea.
- „Poate mai târziu” sau o solicitare rămasă fără răspuns ține o pauză de 30 de zile.
- „Nu mai doresc să primesc solicitări de recenzii” oprește canalele proactive pentru cheia respectivă.
- Maximum 3 solicitări proactive pentru o cheie, la un salon.
- Aceeași programare și același canal nu se numără de două ori.

Butonul public „Lasă o recenzie” rămâne. Nu intră în cele 3 solicitări și nu este oprit de pauză sau de opțiune. Dacă persoana are deja o recenzie, emailul deschide actualizarea, nu o recenzie nouă.

Emailul nu este obligatoriu. Fără adresă, solicitarea automată nu are unde pleca. Linkul de pe pagina de confirmare și cel copiat de salon rămân disponibile, în limitele de mai sus.
## Evaluarea frizerului

- Nota salonului și nota frizerului sunt independente și pot fi trimise separat din același formular.
- Pentru un contact confirmat există o singură evaluare activă per frizer și salon. O programare eligibilă la alt frizer poate crea o evaluare separată.
- Ownerul care lucrează ca frizer este tratat la fel ca orice membru al echipei.
- Ratingurile istorice ale salonului nu sunt copiate în ratingurile frizerilor.
- Pauza, dezabonarea și limita de trei solicitări rămân comune la nivel de client și salon; adăugarea frizerilor nu resetează contorul.
- Evaluările frizerului nu se transferă la alt salon. Ownerul și managerul văd echipa, iar un frizer vede numai evaluările proprii.
