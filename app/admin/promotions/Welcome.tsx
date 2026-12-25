import Link from "next/link";
import {supabaseAdmin} from "@/lib/supabase/admin";
import {isPlatformAdminEmail} from "@/lib/auth/requirePlatformAdmin";
import {creditBalances} from "@/lib/billing/consumables/ledger";
import {activate} from "./actions";

const states:Record<string,string>={
  verify_owner:"Confirmă adresa de email, telefonul salonului și configurarea paginii de programări.",
  disabled:"Oferta nu este activă.", budget:"Fondul promoțional este indisponibil momentan.",
  visit_required:"Configurează serviciile și programul. Este necesară o vizită finalizată, rezervată online de un client distinct.",
  eligible:"Poți activa acum creditele promoționale.", claimed:"Pachet activat.",expired:"Oferta s-a încheiat.",
  ineligible:"Acest salon nu este eligibil pentru o nouă activare.",
};
export default async function Welcome({tenantId,user}:{tenantId:string;user:{id:string;email?:string}}){
  const [status,history,balances,policy]=await Promise.all([
    supabaseAdmin.rpc("phase6_promotion",{p_tenant:tenantId,p_actor:user.id,p_kind:"check",p_request:crypto.randomUUID()}),
    supabaseAdmin.from("phase6_promotions").select("kind,expires_at,revoked_at").eq("tenant_id",tenantId).in("kind",["welcome","reports"]),
    creditBalances(tenantId).catch(()=>[]),
    supabaseAdmin.from("phase6_policy").select("valid_days,credits").single(),
  ]);
  const report=history.data?.find(r=>r.kind==="reports");
  const offer=history.data?.find(r=>r.kind==="welcome");
  const kind=status.data==="eligible"?"welcome":status.data==="claimed" && !report?"reports":null;
  const labels={whatsapp:"WhatsApp (test)",sms:"SMS",marketing_ai:"Marketing AI",assistant:"Asistent AI",email:"Email"};
  return <section className="space-y-3 rounded-xl border border-frz-line bg-frz-card p-5">
    <h2 className="text-xl font-semibold">Welcome Pack</h2>
    <p>{states[status.data]??"Eligibilitatea nu a putut fi verificată."}</p>
    {offer && <p>Data expirării creditelor · {new Date(offer.expires_at).toLocaleDateString("ro-RO")}</p>}
    {report && <p>Demo rapoarte · {report.revoked_at?"retras":"expiră la "+new Date(report.expires_at).toLocaleDateString("ro-RO")}</p>}
    {kind==="welcome" && <p>Credite disponibile timp de {policy.data?.valid_days} zile după activare.</p>}
    {(kind==="welcome" || offer) && <ul className="flex flex-wrap gap-3">{Object.entries(labels).map(([key,label])=>
      <li key={key}>{label} · {kind==="welcome"?policy.data?.credits[key]:balances.find(b=>b.wallet===key)?.promo??0}</li>)}</ul>}
    {kind && <form action={activate}>
      <input type="hidden" name="request" value={crypto.randomUUID()}/><input type="hidden" name="kind" value={kind}/>
      <button className="rounded-lg bg-frz-ink px-4 py-2 text-frz-card">{kind==="welcome"?"Activează pachetul":"Începe cele 7 zile de rapoarte"}</button>
    </form>}
    {isPlatformAdminEmail(user.email)&&<Link href="/admin/promotions" className="underline">Administrare promoții și emailuri</Link>}
  </section>;
}
