import type {Notice,Policy} from "@/lib/notifications/transactional/engine";
import "server-only";
import {createHmac} from "node:crypto";
import {supabaseAdmin as db} from "@/lib/supabase/admin";
import {normalizeRomanianPhone} from "@/lib/phone/normalizeRomanianPhone";
import {getCurrentPlan} from "@/lib/billing/getCurrentPlan";
import {resolveEntitlements,decideEntitlement} from "@/lib/billing/entitlements";
import {graph,cloud,pilot,demoTenant,connectionToken} from "./meta";
import {canSendUtility,matchesUtility} from "./direct";
import {dispatch,template,type Kind} from "./core";
export function recipient(value:string){
 const digits=normalizeRomanianPhone(value);
 const secret=process.env.WHATSAPP_TOKEN_KEY;
 if(!digits||!secret) throw Error("invalid_recipient");
 return {phone:"+"+digits,hash:createHmac("sha256",secret).update("recipient:"+digits).digest("hex")};
}
export async function processTestBooking(tenant:string,id:string,kind:Kind){
 const enabled=tenant===demoTenant&&pilot()&&process.env.WHATSAPP_SEND_ENABLED==="true";
 if(!enabled||!decideEntitlement(resolveEntitlements(await getCurrentPlan(tenant),true),"whatsapp_transactional",{whatsappPilot:enabled}).allowed)return false;
 const {data:c}=await db.from("wa_pilot_connections").select("*").eq("tenant_id",tenant).eq("enabled",true).maybeSingle();
 if(!c||c.phone_id!==process.env.WHATSAPP_TEST_PHONE_ID||c.waba!==process.env.WHATSAPP_TEST_WABA_ID)return false;
 const {data:b}=await db.from("bookings").select("barber_id,date,start_time,status,client_phone,client_name,rescheduled_from").eq("tenant_id",tenant).eq("id",id).maybeSingle();
 if(!b||b.client_name!=="Frizeo QA"||b.status!==(kind==="cancelled"?"cancelled":"confirmed"))return false;
 const slot=b.date+"T"+b.start_time.slice(0,5);
 const now=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",dateStyle:"short",timeStyle:"short"}).format(new Date()).replace(" ","T");
 const minutes=(Date.parse(slot+"Z")-Date.parse(now+"Z"))/60000;
 if(!(minutes>0)|| (kind==="reminder"&&minutes>120) || (kind==="rescheduled"&&!b.rescheduled_from) || (kind==="confirmation"&&b.rescheduled_from))return false;
 const {phone,hash}=recipient(b.client_phone);
 const {data:a}=await db.from("wa_pilot_consent").select("granted,recipient_hash,phone_id").eq("tenant_id",tenant).eq("booking_id",id).order("id",{ascending:false}).limit(1).maybeSingle();
 if(!a?.granted||a.recipient_hash!==hash||a.phone_id!==c.phone_id)return false;
 const token=connectionToken(tenant,c);
 const list=await graph(c.waba+"/message_templates?fields=name,status,language,category,components&name="+template(kind),token);
 if(!list.data?.some((x:Parameters<typeof matchesUtility>[1])=>matchesUtility(kind,x)))return false;
 const health=await graph(c.phone_id+"?fields=health_status",token);
 if(!canSendUtility(health.health_status))return false;
 const event=kind==="cancelled"?"cancellation":kind==="rescheduled"?"reschedule":kind;
 const notice:Notice={tenant,barber:b.barber_id,booking:id,event,revision:slot,recipientRef:hash,language:"ro"};
 const load=async():Promise<Policy>=>{
   const [sender,latest,stop]=await Promise.all([
     db.from("wa_pilot_connections").select("enabled").eq("tenant_id",tenant).eq("connected_at",c.connected_at).maybeSingle(),
     db.from("wa_pilot_consent").select("granted,recipient_hash,phone_id").eq("tenant_id",tenant).eq("booking_id",id).order("id",{ascending:false}).limit(1).maybeSingle(),
     db.from("wa_pilot_consent").select("id").eq("tenant_id",tenant).eq("phone_id",c.phone_id).eq("recipient_hash",hash).eq("version","stop-1").limit(1)
   ]);
   const granted=!!sender.data?.enabled && !!latest.data?.granted && latest.data.recipient_hash===hash &&
     latest.data.phone_id===c.phone_id && stop.data?.length===0;
   return {tenant,entitled:enabled,senders:[{tenant,barber:null,waba:c.waba,phoneId:c.phone_id,state:"active",credentialRef:tenant}],
 templates:[{tenant,waba:c.waba,event,language:"ro",name:template(kind),approved:true,category:"UTILITY"}],
 consent:{tenant,recipientRef:a.recipient_hash,granted,withdrawn:!granted},smsAllowed:false,emailAllowed:false,alreadyQueued:[]};
 };
 const key=["wa",id,kind,slot].join(":");
 const wamid=await dispatch({phone,key,kind,params:[b.date,b.start_time.slice(0,5)]},cloud(c.phone_id,token),{
  notice,load,list:process.env.WHATSAPP_TEST_ALLOWLIST??"",
  reserve:async()=>{
   const {data,error}=await db.rpc("wa_pilot_claim",{p_tenant:tenant,p_booking:id,p_recipient:hash,p_phone:c.phone_id,p_kind:kind,p_slot:slot,p_limit:Number(process.env.WHATSAPP_DAILY_LIMIT??5)});
   if(error)throw Error("claim_failed");
   return data;
  },
  finish:async(state)=>{
   // The isolated review deployment does not enable the commercial checkout.
   const result=await db.rpc("frizeo3_credit_finish",{p_tenant:tenant,p_wallet:"whatsapp",p_key:key,p_state:state});
   if(result.error||!result.data)throw Error("reconcile_required");
   await db.from("wa_pilot_messages").update({state:state==="released"?"failed":"uncertain"}).eq("tenant_id",tenant).eq("operation_key",key).eq("state","reserved");}
 });
 if(!wamid)return false;
 const {error}=await db.from("wa_pilot_messages").update({wamid}).eq("tenant_id",tenant).eq("operation_key",key).select("id").single();
 if(error)throw Error("reconcile_required");
 return true;
}
