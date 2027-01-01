import {acceptsPilotRequest} from "@/lib/whatsapp/pilotOrigin";
import {origin} from "@/lib/whatsapp/meta";
import {supabaseAdmin as db} from "@/lib/supabase/admin";
import {saveConsent} from "@/lib/whatsapp/worker";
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
  return await saveConsent(b.tenant_id,id,b.client_phone,granted)?Response.json({ok:true}):deny();
 }catch{return deny()}
}
