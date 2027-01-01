import "server-only";
import { requireTenantAccess, isAuthError } from "@/lib/auth/requireTenantAccess";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { demoTenant, origin, connectionToken, appId } from "@/lib/whatsapp/meta";
import { reviewHost } from "@/lib/whatsapp/pilotOrigin";
import { billingMode } from "@/lib/whatsapp/onboarding";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const deny = () => new Response(null, {status:404});
  if (origin !== "https://"+reviewHost || new URL(req.url).origin !== origin ||
      process.env.WHATSAPP_SEND_ENABLED !== "false") return deny();
  const auth = await requireTenantAccess(["owner"]);
  if (isAuthError(auth) || auth.tenantId !== demoTenant) return deny();
  const {data:c} = await supabaseAdmin.from("wa_pilot_connections")
    .select("enabled,token_box,waba,phone_id").eq("tenant_id",demoTenant).single();
  if (!c || c.enabled !== false || billingMode(demoTenant,c,process.env)!=="qa") return deny();
  const reply=(value:object)=>Response.json(value,{headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
  const version=process.env.WHATSAPP_GRAPH_VERSION;
  const secret=process.env.WHATSAPP_APP_SECRET?.trim();
  if (!version || !/^v\d+\.\d+$/.test(version) || !secret) return deny();
  try {
    const token=connectionToken(demoTenant,c);
    const base="https://graph.facebook.com/"+version+"/";
    // Keep input_token out of the outbound request URL, including HTTP tracing.
    const options={cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)} as const;
    const batch=async (credential:string)=>{
      const response=await fetch(base,{...options,method:"POST",
        headers:{Authorization:"Bearer "+credential},
        body:new URLSearchParams({batch:JSON.stringify([{method:"GET",relative_url:
          "debug_token?input_token="+encodeURIComponent(token)}])})});
      const result=await response.json();
      return Array.isArray(result)?JSON.parse(result[0].body):result;
    };
    let debug=await batch(appId+"|"+secret);
    if(!debug?.data)debug=await batch(token);
    const read=async(path:string)=>(await fetch(base+path,{...options,headers:{Authorization:"Bearer "+token}})).json();
    const [me,phones,phone,apps]=await Promise.all([read("me?fields=id,name"),read(c.waba+"/phone_numbers?fields=id"),
      read(c.phone_id+"?fields=id"),read(c.waba+"/subscribed_apps")]);
    const d=debug?.data;
    const id=(v:unknown)=>typeof v==="string" && /^\d{6,22}$/.test(v)?v:null;
    const scope=(v:unknown)=>typeof v==="string" && /^[a-z_]{3,48}$/.test(v)?v:null;
    const code=(v:unknown)=>Number.isSafeInteger(v)?v:null;
    return reply({debug_error:code(debug?.error?.code),is_valid:d?.is_valid===true,app_id:id(d?.app_id),
      user_id:id(d?.user_id),me:id(me?.id),
      qa_name_match:["Frizeo Messaging QA","Frizeo WhatsApp QA"].includes(me?.name),
      admin_name_match:me?.name==="Frizeo Messaging",
      type:["SYSTEM_USER","USER","APP"].includes(d?.type)?d.type:null,
      issued_at:code(d?.issued_at),expires_at:code(d?.expires_at),data_access_expires_at:code(d?.data_access_expires_at),
      scopes:Array.isArray(d?.scopes)?d.scopes.map(scope):null,
      granular_scopes:Array.isArray(d?.granular_scopes)?d.granular_scopes.map((g:{scope:string;target_ids?:string[]})=>({
        scope:scope(g.scope),targets:g.target_ids?.map(v=>v===c.waba?"test_waba":v===c.phone_id?"test_phone":"other")??null})):null,
      waba_has_phone:phones?.data?.some((p:{id:string})=>p.id===c.phone_id)??null,
      phone_access:phone?.id===c.phone_id,app_subscribed:apps?.data?.some((a:{whatsapp_business_api_data?:{id:string}})=>a.whatsapp_business_api_data?.id===appId)??null,
      read_errors:[me,phones,phone,apps].map(v=>code(v?.error?.code))});
  } catch {return reply({diagnostic:"unavailable"});}
}
