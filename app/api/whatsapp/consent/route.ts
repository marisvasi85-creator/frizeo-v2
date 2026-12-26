import {acceptsPilotRequest} from "@/lib/whatsapp/pilotOrigin";
import {origin,demoTenant} from "@/lib/whatsapp/meta";
import {supabaseAdmin as db} from "@/lib/supabase/admin";
import {recipient} from "@/lib/whatsapp/worker";
import {enforceRateLimit} from "@/lib/security/rateLimit";
export async function POST(req:Request){
 const deny=()=>new Response(null,{status:404});
 if(!acceptsPilotRequest(req,origin))return deny();
 try{
  const {id,token,granted}=await req.json();
  if(typeof token!=="string"||!token||typeof id!=="string"||typeof granted!=="boolean")return deny();
  const limit=await enforceRateLimit(req,{bucket:"wa-consent",identifier:id,limit:10,windowSeconds:60});
  if(limit)return limit;
  const {data:b}=await db.from("bookings").select("tenant_id,client_phone,status").eq("id",id).eq("cancel_token",token).eq("client_name","Frizeo QA").maybeSingle();
  if(!b||(granted&&b.status!=="confirmed"))return deny();
  const {data:t}=await db.from("tenants").select("id").eq("id",b.tenant_id).eq("slug","demo-barber-salon").maybeSingle();
  if(!t||t.id!==demoTenant||!process.env.WHATSAPP_TEST_PHONE_ID)return deny();
  const {error}=await db.from("wa_pilot_consent").insert({tenant_id:t.id,booking_id:id,recipient_hash:recipient(b.client_phone).hash,phone_id:process.env.WHATSAPP_TEST_PHONE_ID,granted});
  return error?deny():Response.json({ok:true});
 }catch{return deny()}
}
