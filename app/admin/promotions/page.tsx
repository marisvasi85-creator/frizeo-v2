import {getMarketingAIProviderConfig} from "@/lib/marketing-ai/providers/config";
import {getAssistantModel} from "@/lib/assistant/config";
import {notFound} from "next/navigation";
import {getAuthUser} from "@/lib/auth/getAuthUser";
import {isPlatformAdminEmail} from "@/lib/auth/requirePlatformAdmin";
import {phase1Enabled} from "@/lib/billing/phase1";
import {supabaseAdmin} from "@/lib/supabase/admin";
import {launchDrafts} from "@/lib/frizeo-email/launchDrafts";
import {renderMarketingEmail} from "@/lib/frizeo-email/renderEmail";
import {manage} from "./actions";

const messages:Record<string,string>={ok:"Salvat.",duplicate:"Operațiune deja înregistrată.",budget:"Cost necunoscut sau plafon depășit.",inactive:"Beneficiu inactiv.",ineligible:"Salon invalid.",error:"Operațiune nereușită."};
const labels:Record<string,string>={whatsapp:"WhatsApp",sms:"SMS",marketing_ai:"Marketing AI",assistant:"Asistent AI",email:"Email"};
const audiences=["Owneri activi","Owneri Free","Eligibili fără activare","Saloane inactive","Configurare incompletă","Sold epuizat","Owneri Free interesați de Pro"];
function field(name:string,label:string,value:number,min=0,max=100000) {
  return <label key={name} className="grid gap-1">{label}<input className="rounded border bg-transparent p-2" required name={name} type="number" defaultValue={value} min={min} max={max}/></label>;
}
function requestId() {return <input type="hidden" name="request" value={crypto.randomUUID()}/>;}

export default async function Promotions({searchParams}:{searchParams:Promise<{result?:string}>}) {
  if (!phase1Enabled() || !isPlatformAdminEmail((await getAuthUser())?.email)) notFound();
  const [{data:cfg},{data:history},{data:lots},{data:subs}]=await Promise.all([
    supabaseAdmin.from("phase6_policy").select("*").single(),
    supabaseAdmin.from("phase6_promotions").select("tenant_id,actor,request_id,kind,cost_bani,created_at,expires_at,revoked_at").order("created_at",{ascending:false}).limit(100),
    supabaseAdmin.from("frizeo3_credit_lots").select("tenant_id,source_ref,units,available,wallet").eq("source","promo"),
    supabaseAdmin.from("subscriptions").select("tenant_id,commercial_seats,status,current_period_start"),
  ]);
  if (!cfg || !history || !lots || !subs) return <p>Date indisponibile.</p>;
  const claims=history.filter(row=>row.kind==="welcome");
  const converted=claims.filter(c=>subs.some(s=>s.tenant_id===c.tenant_id && s.commercial_seats && s.status==="active" && Date.parse(s.current_period_start)>=Date.parse(c.created_at)));
  const result=(await searchParams).result;
  const marketing=getMarketingAIProviderConfig();
  const assistant=process.env.OPENAI_API_KEY?.trim() ? getAssistantModel() :
    (process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()) ?
      process.env.FRIZEO_ASSISTANT_MODEL?.trim() || process.env.MARKETING_AI_MODEL?.trim() || "gemini-3.1-flash-lite" : "neconfigurat";
  const recent=await supabaseAdmin.from("usage_ledger").select("feature,provider,model,phase4_cost_minor,currency,provider_outcome")
    .in("feature",["marketing_ai","assistant_ai","frizeo_email"]).order("created_at",{ascending:false}).limit(20);
  return <main className="mx-auto max-w-5xl space-y-6 p-4">
    <h1 className="text-2xl font-semibold">Promoții și comunicări Frizeo</h1>
    {result && <p role="status">{messages[result]??"Verifică istoricul."}</p>}
    <p>Ultimele 100 de operațiuni · {claims.length} activări · {converted.length} saloane trecute la Pro activ · {history.reduce((s,r)=>s+(r.cost_bani??0),0)/100} lei cost estimat. Costul efectiv necesită reconciliere cu furnizorii.</p>
    <form action={manage} className="space-y-4 rounded-xl border p-5">
      {requestId()}<input type="hidden" name="kind" value="config"/>
      <h2 className="font-semibold">Welcome Pack</h2>
      <label><input type="checkbox" name="enabled" defaultChecked={cfg.enabled}/> Permite activarea de către saloanele eligibile</label>
      <p>Bugetul lunar acoperă și acordările manuale. Un cost zero blochează acordarea automată. Sumele sunt în bani, 100 bani = 1 leu.</p>
      <div className="grid gap-3 md:grid-cols-3">
        {field("budget_bani","Buget lunar (bani)",cfg.budget_bani,0,100000000)}
        {field("cost_bani","Cost maxim estimat per pachet (bani)",cfg.cost_bani??0,0,100000000)}
        {field("beneficiaries","Acordări pe lună",cfg.beneficiaries)}
        {field("valid_days","Valabilitate promoții în zile",cfg.valid_days,1,365)}
        {field("minimum_visits","Clienți distincți cu vizite finalizate",cfg.minimum_visits,1,10)}
        {field("automation_limit","Automatizări active per salon",cfg.automation_limit,0,100)}
        {Object.entries(labels).map(([k,label])=>field(k,label,cfg.credits[k]))}
      </div>
      <button className="rounded border px-4 py-2">Salvează politica</button>
    </form>
    <form action={manage} className="space-y-4 rounded-xl border p-5">
      {requestId()}<h2 className="font-semibold">Acordare manuală · {cfg.valid_days} zile</h2>
      <label>ID salon <input required name="tenant" className="w-full rounded border bg-transparent p-2"/></label>
      <div className="grid gap-3 md:grid-cols-3">{Object.entries(labels).map(([k,label])=>field(k,label,0))}
        <label>Cost estimat în bani<input required className="w-full rounded border bg-transparent p-2" name="cost_bani" type="number" min="1" max="100000000"/></label></div>
      <button name="kind" value="manual" className="rounded border p-2">Acordă creditele</button>
      <button name="kind" value="pro" className="rounded border p-2">Acordă acces premium fără credite sau locuri</button>
    </form>
    <h2 className="font-semibold">Istoric · unități rezervate sau consumate</h2>
    {history.map(h=><details key={h.request_id} className="break-words rounded border p-3">
      <summary>{new Date(h.created_at).toLocaleString("ro-RO")} · {h.kind} · {h.tenant_id} {h.revoked_at?"(revocat)":""}</summary>
      <p>Operator {h.actor} · referință {h.request_id}</p>
      {lots.filter(l=>l.source_ref===h.request_id && l.tenant_id===h.tenant_id).map(l=><p key={l.wallet}>{labels[l.wallet]} · {l.units-l.available}/{l.units}</p>)}
      {!h.revoked_at && Date.parse(h.expires_at)>new Date().getTime() && <form action={manage}>
        {requestId()}<input type="hidden" name="target" value={h.request_id}/><input type="hidden" name="tenant" value={h.tenant_id}/>
        <button name="kind" value="revoke" className="underline">Revocă beneficiul rămas</button>
      </form>}
    </details>)}
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">Furnizori și costuri</h2>
      <p>Configurație server · Marketing AI {marketing.provider} / {marketing.model} · Asistent {assistant}</p>
      <p>Ultimele 20 de apeluri înregistrate. Costurile calculate provin din tarifele configurate.</p>
      {recent.error ? <p>Istoric indisponibil.</p> : !recent.data.length ? <p>Nu există apeluri înregistrate.</p> :
        recent.data.map((r,i)=><p key={i}>{r.feature} · {r.provider} / {r.model??"—"} · {r.provider_outcome} · {r.phase4_cost_minor==null?"cost necunoscut":r.phase4_cost_minor/100+" "+r.currency}</p>)}
    </section>
    <h2 className="text-xl font-semibold">Frizeo Email · schițe fără expediere</h2>
    {launchDrafts().map((d,i)=><details key={d.subject} className="rounded border p-3">
      <summary>{d.subject} · {audiences[i]}</summary>
      <iframe title={d.subject} sandbox="" className="h-96 w-full" srcDoc={renderMarketingEmail({...d,unsubscribeUrl:"https://example.invalid/preview"})}/>
    </details>)}
  </main>;
}
