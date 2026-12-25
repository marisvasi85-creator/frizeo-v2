import {pilot} from "@/lib/whatsapp/meta";
import {signature} from "@/lib/whatsapp/core";
import {supabaseAdmin} from "@/lib/supabase/admin";
export const dynamic="force-dynamic";
export function GET(req:Request){
 const q=new URL(req.url).searchParams, token=process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
 if(!pilot()||!token||q.get("hub.mode")!=="subscribe"||q.get("hub.verify_token")!==token||!q.get("hub.challenge"))
   return new Response(null,{status:404});
 return new Response(q.get("hub.challenge"),{headers:{"Content-Type":"text/plain","Cache-Control":"no-store"}});
}
export async function POST(req:Request){
 if(!pilot()) return new Response(null,{status:404});
 const raw=Buffer.from(await req.arrayBuffer());
 if(!signature(raw,req.headers.get("x-hub-signature-256"),process.env.WHATSAPP_APP_SECRET??""))
   return new Response(null,{status:403});
 try{
   const body=JSON.parse(raw.toString());
   if(body.object!=="whatsapp_business_account") return new Response(null,{status:400});
   for(const entry of body.entry??[]) for(const change of entry.changes??[]){
     const phone=change.value?.metadata?.phone_number_id;
     if(!phone||phone!==process.env.WHATSAPP_TEST_PHONE_ID||change.field!=="messages") continue;
     for(const status of change.value.statuses??[]){
       if(!["sent","delivered","read","failed"].includes(status.status)) continue;
       const {data,error}=await supabaseAdmin.rpc("wa_pilot_status",{p_waba:entry.id,p_phone:phone,p_id:status.id,p_state:status.status});
       if(error||!data) return new Response(null,{status:503});
     }
   }
   return new Response(null,{status:200});
 }catch{return new Response(null,{status:400})}
}
