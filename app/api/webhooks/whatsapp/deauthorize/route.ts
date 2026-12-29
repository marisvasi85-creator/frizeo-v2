import {pilotTenant} from "@/lib/whatsapp/onboarding";
import {systemRef} from "@/lib/whatsapp/direct";
import { readMetaSignedRequest } from "@/lib/integrations/meta/signedRequest";
import { supabaseAdmin as db } from "@/lib/supabase/admin";
import { demoTenant, origin, unseal, graph } from "@/lib/whatsapp/meta";
import { acceptsPilotRequest } from "@/lib/whatsapp/pilotOrigin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const reply = (status: number) => new Response(null, {status, headers:{"Cache-Control":"no-store"}});
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!acceptsPilotRequest(req, origin, true) || !secret) return reply(404);
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded"))
    return reply(415);
  if (Number(req.headers.get("content-length")) > 8192) return reply(413);
  const form = await req.formData().catch(()=>null);
  const signed = form?.get("signed_request");
  if (typeof signed !== "string" || signed.length > 4096 ||
      !readMetaSignedRequest(signed,secret).ok) return reply(403);

  // The Facebook actor is not the system user. A notification alone cannot
  // authorize removing someone else's credentials. Check the actual WABA grant.
  const tenants=new Set([demoTenant,...(process.env.WHATSAPP_PILOT_TENANTS??"").split(",").map(x=>x.trim())]);
  let retry=false;
  for(const tenant of tenants){
    if(!pilotTenant(origin,tenant,process.env))continue;
    const current=await db.from("wa_pilot_connections").select("token_box,connected_at,waba,phone_id").eq("tenant_id",tenant).maybeSingle();
    if(current.error){retry=true;continue}
    if(!current.data?.token_box||current.data.token_box===systemRef)continue;
    const {waba,phone_id:phone}=current.data;
    try {
      const token = unseal(current.data.token_box,tenant+":"+phone);
      const list = await graph(waba+"/phone_numbers?fields=id&limit=100",token);
      if (!Array.isArray(list.data)) return reply(503);
      if (list.data.some((item:{id:string})=>item.id===phone)) continue;
      if (list.paging?.next) return reply(503);
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "meta_invalid_token") return reply(503);
    }

    // Retain routing for outstanding receipts. Protect a newer connection from replay.
    const result = await db.from("wa_pilot_connections").update({enabled:false,token_box:""})
      .eq("tenant_id",tenant).eq("waba",waba).eq("phone_id",phone)
      .eq("connected_at",current.data.connected_at);
    if(result.error)retry=true;
  }
  return reply(retry ? 503 : 200);
}
