import {systemRef} from "@/lib/whatsapp/direct";
import { readMetaSignedRequest } from "@/lib/integrations/meta/signedRequest";
import { supabaseAdmin as db } from "@/lib/supabase/admin";
import { demoTenant, origin, unseal, graph } from "@/lib/whatsapp/meta";
import { acceptsPilotRequest } from "@/lib/whatsapp/pilotOrigin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const reply = (status: number) => new Response(null, {status, headers:{"Cache-Control":"no-store"}});
  const secret = process.env.WHATSAPP_APP_SECRET;
  const phone = process.env.WHATSAPP_TEST_PHONE_ID;
  const waba = process.env.WHATSAPP_TEST_WABA_ID;
  if (!acceptsPilotRequest(req, origin, true) || !secret || !phone || !waba ||
      !/^\d+$/.test(waba) || !/^\d+$/.test(phone)) return reply(404);
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded"))
    return reply(415);
  if (Number(req.headers.get("content-length")) > 8192) return reply(413);
  const form = await req.formData().catch(()=>null);
  const signed = form?.get("signed_request");
  if (typeof signed !== "string" || signed.length > 4096 ||
      !readMetaSignedRequest(signed,secret).ok) return reply(403);

  // The Facebook actor is not the system user. A notification alone cannot
  // authorize removing someone else's credentials. Check the actual WABA grant.
  const current = await db.from("wa_pilot_connections").select("token_box,connected_at")
    .eq("tenant_id",demoTenant).eq("waba",waba).eq("phone_id",phone).maybeSingle();
  if (current.error) return reply(503);
  if (!current.data || !current.data.token_box || current.data.token_box===systemRef) return reply(200);
  try {
    const token = unseal(current.data.token_box,demoTenant+":"+phone);
    const list = await graph(waba+"/phone_numbers?fields=id&limit=100",token);
    if (!Array.isArray(list.data)) return reply(503);
    if (list.data.some((item:{id:string})=>item.id===phone)) return reply(200);
    if (list.paging?.next) return reply(503);
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "meta_invalid_token") return reply(503);
  }

  // Retain routing for outstanding receipts. Protect a newer connection from replay.
  const result = await db.from("wa_pilot_connections").update({enabled:false,token_box:""})
    .eq("tenant_id",demoTenant).eq("waba",waba).eq("phone_id",phone)
    .eq("connected_at",current.data.connected_at);
  return reply(result.error ? 503 : 200);
}
