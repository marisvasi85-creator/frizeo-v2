import {quotePro,commercial} from "../lib/billing/commercial.ts";
// Scenario inputs, not an FX feed or a determination of the applicable tax regime.
const usd=4.6,eur=5.1,vat=0.21,wa=0.029*usd,sms=0.035*eur;
const marketing=(1200*.25+600*1.50)*usd/1e6;
const assistant=(3000*.25+450*1.50)*usd/1e6;
const email=.9*usd/1000;
const fmt=v=>v.toFixed(2);
console.log("# Sensibilitatea ofertei · 25 decembrie 2026\n");
console.log("Scenariu în lei. Preț final cu TVA ipotetic 21%, cursuri de lucru 4,60 lei/USD și 5,10 lei/EUR. Stripe pentru card SEE standard 1,5% + 1 leu și Billing 0,7% din brut. WhatsApp Utility la 0,029 USD, fiecare mesaj taxabil. Marketing și Asistent pe Gemini Flash-Lite cu 1.200/600 și 3.000/450 tokeni intrare/ieșire per operațiune, cumulat pe toate apelurile. Email la cost marginal de depășire. Fără SMS lunar.\n");
console.log("Contribuția este suma disponibilă pentru costurile fixe și profit. Nu include găzduire, Supabase, Vercel, contabilitate, suport, rambursări, conversie valutară, promoții sau costurile necunoscute ale furnizorilor. Resend Pro, dacă se folosește, adaugă 92 lei/lună pe platformă cu 50.000 emailuri incluse. Înlocuiește costul marginal pentru mesajele din cotă ca să eviți dubla contabilizare.\n");
console.log("|Locuri|Consum|Brut|TVA|Stripe|WhatsApp|Marketing AI|Asistent|Email|Contribuție|% net|\n|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
for(const n of [1,2,3,5,10]){
 const q=quotePro(n),net=q.amount/(1+vat),fee=1+q.amount*.022;
 for(const f of [.25,.5,.75,1]){
  const direct=[q.whatsapp*wa,q.marketing_ai*marketing,q.assistant*assistant,q.email*email].map(x=>x*f);
  const c=net-fee-direct.reduce((x,y)=>x+y);
  console.log('|'+[n,f*100+'%',q.amount,...[q.amount-net,fee,...direct,c,c/net*100].map(fmt)].join('|')+'|');
 }
}
console.log("\n## Pachete suplimentare\n\nUn segment per SMS, fără Billing pentru plăți unice. Un SMS lung sau cu diacritice poate consuma mai multe segmente.\n\n|Sold|Unități|Brut|Procesare|Cost direct|Contribuție|\n|---|---:|---:|---:|---:|---:|");
for(const [wallet,items] of Object.entries(commercial.packs)){
 for(const [units,price] of items){
  const fee=1+.015*price, cost=units*({whatsapp:wa,sms,marketing_ai:marketing})[wallet];
  console.log('|'+[wallet,units,price,...[fee,cost,price/(1+vat)-fee-cost].map(fmt)].join('|')+'|');
 }
}
const w=commercial.welcome;
console.log("\nWelcome Pack utilizat integral ≈ "+fmt(w.whatsapp*wa+w.sms*sms+w.marketing_ai*marketing+w.assistant*assistant+w.email*email)+" lei înainte de rapoarte, infrastructură și risc. Nu folosi această valoare drept plafon garantat. Tarifele, intervalul WhatsApp și ipotezele sunt în PHASE6_READINESS.md.");
