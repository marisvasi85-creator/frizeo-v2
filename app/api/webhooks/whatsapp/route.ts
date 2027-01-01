import {pilotTenant,idOK} from "@/lib/whatsapp/onboarding";
import {acceptsPilotRequest} from "@/lib/whatsapp/pilotOrigin";
import {pilot,origin} from "@/lib/whatsapp/meta";
import {webhookFoundationResponse} from "@/lib/integrations/webhooks/foundation";
import {cloudReceipts} from "@/lib/notifications/transactional/cloud";
import {recipient} from "@/lib/whatsapp/worker";
import {supabaseAdmin} from "@/lib/supabase/admin";
export const dynamic="force-dynamic";
export function GET(req:Request){
 const q=new URL(req.url).searchParams, token=process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
 if(!acceptsPilotRequest(req,origin,true)||!token||q.get("hub.mode")!=="subscribe"||q.get("hub.verify_token")!==token||!q.get("hub.challenge"))
   return new Response(null,{status:404});
 return new Response(q.get("hub.challenge"),{headers:{"Content-Type":"text/plain","Cache-Control":"no-store"}});
}
export async function POST(req:Request){
 if(!pilot()) return webhookFoundationResponse();
 if(!acceptsPilotRequest(req,origin,true))return webhookFoundationResponse();
 const raw=Buffer.from(await req.arrayBuffer());
 try{
   const owners=new Map<string,string|null>();
   async function resolve(waba:string,phone:string){
     if(!idOK(waba)||!idOK(phone))return null;
     const key=waba+":"+phone;
     if(!owners.has(key)){
       const {data,error}=await supabaseAdmin.from("wa_pilot_connections").select("tenant_id").eq("waba",waba).eq("phone_id",phone).maybeSingle();
       if(error)throw Error("lookup_failed");
       owners.set(key,data&&pilotTenant(origin,data.tenant_id,process.env)?data.tenant_id:null);
     }
     return owners.get(key);
   }
   const receipts=await cloudReceipts(raw,req.headers.get("x-hub-signature-256")??"",process.env.WHATSAPP_APP_SECRET??"",async(waba,phoneId)=>{
     const tenant=await resolve(waba,phoneId);
     if(!tenant)return null;
     return {tenant,waba,phoneId,credentialRef:tenant,state:"active",barber:null};
   });
   const body=JSON.parse(raw.toString());
   for(const entry of body.entry??[]) for(const change of entry.changes??[]){
     const phone=change.value?.metadata?.phone_number_id;
     if(change.field!=="messages"||!change.value?.messages?.length)continue;
     const tenant=await resolve(entry.id,phone);
     if(!tenant)continue;
     for(const m of change.value.messages??[]){
       if(m.type!=="text"||m.text?.body?.trim().toUpperCase()!=="STOP"||!m.id||!/^40\d{9}$/.test(m.from))continue;
       const {error}=await supabaseAdmin.from("wa_pilot_consent").insert({tenant_id:tenant,booking_id:"stop:"+m.id,phone_id:phone,recipient_hash:recipient(m.from).hash,granted:false,version:"stop-1"});
       if(error&&error.code!=="23505")return new Response(null,{status:503});
     }
   }
   for(const r of receipts){
     const {data,error}=await supabaseAdmin.rpc("wa_pilot_status",{p_waba:r.waba,p_phone:r.phoneId,p_id:r.messageId,p_state:r.status});
     if(error||!data)return new Response(null,{status:503});
   }
   return new Response(null,{status:200});
 }catch(e){return new Response(null,{status:e instanceof Error&&e.message==="invalid_signature"?403:e instanceof SyntaxError?400:503})}
}
