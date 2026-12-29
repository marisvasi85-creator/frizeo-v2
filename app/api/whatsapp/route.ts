import {systemPilot,systemRef,ensureTestSubscription} from "@/lib/whatsapp/direct";
import {reviewMessage} from "@/lib/whatsapp/review";
import {acceptsPilotRequest} from "@/lib/whatsapp/pilotOrigin";
import {prepareSender} from "@/lib/notifications/transactional/cloud";
import {requireTenantAccess,isAuthError} from "@/lib/auth/requireTenantAccess";
import {supabaseAdmin as db} from "@/lib/supabase/admin";
import {MetaRequestError,appId,origin,demoTenant,graph,seal,connectionToken} from "@/lib/whatsapp/meta";
import {kinds,template} from "@/lib/whatsapp/core";

export async function POST(req:Request){
 const deny=(status=403)=>Response.json({ok:false},{status});
 if(!acceptsPilotRequest(req,origin)) return deny();
 const auth=await requireTenantAccess(["owner"]);
 if(isAuthError(auth)) return deny();
 const tenant=auth.tenantId;
 const {data:demo}=await db.from("tenants").select("id").eq("id",tenant).eq("slug","demo-barber-salon").maybeSingle();
 if(tenant!==demoTenant||!demo) return deny();
 try {
  const {action,code,phone,waba,id,kind,nonce}=await req.json();
  if(action==="review-send"||action==="review-check"){
   try{
    let detail="";
    const result=await reviewMessage({origin,token:systemPilot(origin,tenant,process.env)?.token??process.env.WHATSAPP_REVIEW_TOKEN,
      sender:process.env.WHATSAPP_TEST_PHONE_ID,waba:process.env.WHATSAPP_TEST_WABA_ID,
      recipient:process.env.WHATSAPP_TEST_ALLOWLIST},action==="review-send",graph,async()=>{
       const {data,error}=await db.rpc("consume_api_rate_limit",{p_bucket:"wa-review",p_identifier_hash:tenant,p_limit:1,p_window_seconds:86400});
       return !error&&data===true;
      },value=>{detail=value});
    if(action==="review-check" && (result==="ready"||result==="sample_warning")){
     // Read only. The atomic claim above remains authoritative when sending.
     const {data:window,error}=await db.from("api_rate_limits").select("window_started_at,request_count")
      .eq("bucket","wa-review").eq("identifier_hash",tenant).maybeSingle();
     if(error)throw error;
     if(window && window.request_count>0){
      const next=Date.parse(window.window_started_at)+86400000;
      if(next>Date.now()){
       const time=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bucharest",dateStyle:"medium",timeStyle:"medium"})
        .format(new Date(Math.ceil(next/1000)*1000));
       return Response.json({result:"cooldown",detail:(result==="sample_warning"?"Meta billing warning 141006 for the test account. ":"")+
        "Next test after "+time+" (Europe/Bucharest). Check again then."},{headers:{"Cache-Control":"no-store"}});
      }
     }
    }
    if(action==="review-send")console.info("wa-review",result,detail);
    return Response.json({result,detail},{headers:{"Cache-Control":"no-store"}});
   }catch(e){return Response.json({result:e instanceof Error&&e.message==="meta_invalid_token"?"expired":"unknown"},{status:502})}
  }
  const {data:current,error}=await db.from("wa_pilot_connections").select("*").eq("tenant_id",tenant).maybeSingle();
  if(error) return deny(503);
  if(action==="sync"&&!current){
   const qa=systemPilot(origin,tenant,process.env);
   if(!qa)return deny();
   return await readTemplates(qa.waba,qa.token);
  }
  if(action==="bind-system-test"){
   const qa=systemPilot(origin,tenant,process.env);
   if(!qa||current)return deny(409);
   const numbers=await graph(qa.waba+"/phone_numbers?fields=id,display_phone_number",qa.token);
   if(!numbers.data?.some((n:{id:string;display_phone_number:string})=>
     n.id===qa.phone_id&&n.display_phone_number.replace(/\D/g,"")==="15551587689"))return deny();
   try{
    if(!await ensureTestSubscription(qa,appId,graph))return deny(424);
   }catch(error){
    if(error instanceof MetaRequestError){
     const {http,code,subcode}=error;
     return Response.json({ok:false,subscriptionError:{http,code,subcode}},{status:502});
    }
    return deny(502);
   }
   const result=await db.from("wa_pilot_connections").insert({
     tenant_id:tenant,waba:qa.waba,phone_id:qa.phone_id,token_box:systemRef,enabled:false
   });
   return result.error?deny(result.error.code==="23505"?409:503):Response.json({ok:true});
  }
  if(action==="start"&&!current){
   const value=crypto.randomUUID();
   const saved=await db.from("wa_pilot_signup").upsert({tenant_id:tenant,owner_id:auth.user.id,nonce:value,expires:new Date(Date.now()+180000).toISOString()});
   return saved.error?deny(503):Response.json({nonce:value});
  }
  if(action==="connect"){
   if(typeof nonce!=="string")return deny();
   const {data:session}=await db.from("wa_pilot_signup").delete().eq("tenant_id",tenant).eq("owner_id",auth.user.id).eq("nonce",nonce).gt("expires",new Date().toISOString()).select("*").maybeSingle();
   if(!session)return deny();
   const secret=process.env.WHATSAPP_APP_SECRET;
   if(current||!secret||!code||typeof code!=="string"||!/^\d+$/.test(waba)||!/^\d+$/.test(phone)||
    phone!==process.env.WHATSAPP_TEST_PHONE_ID||waba!==process.env.WHATSAPP_TEST_WABA_ID) return deny();
   const {access_token:token}=await graph("oauth/access_token",undefined,{client_id:appId,client_secret:secret,code});
   if(!token) return deny();
   const numbers=await graph(waba+"/phone_numbers?fields=id,code_verification_status",token);
   if(!numbers.data?.some((n:{id:string;code_verification_status:string})=>n.id===phone&&n.code_verification_status==="VERIFIED")) return deny();
   prepareSender({tenant,owner:session.owner_id,nonce:session.nonce,expires:Date.parse(session.expires),used:false},
    {tenant,owner:auth.user.id,nonce},{waba,phoneId:phone,credentialRef:tenant,coexistenceEligible:false},false);
   const box=seal(token,tenant+":"+phone);
   if(!(await graph(waba+"/subscribed_apps",token,{})).success) return deny(502);
   const result=await db.from("wa_pilot_connections").insert({tenant_id:tenant,phone_id:phone,waba,token_box:box});
   if(result.error) return deny(503);
   return Response.json({ok:true});
  }
  if(!current||current.phone_id!==process.env.WHATSAPP_TEST_PHONE_ID||current.waba!==process.env.WHATSAPP_TEST_WABA_ID) return deny();
  if(action==="disconnect"){
    const paused=await db.from("wa_pilot_connections").update({enabled:false}).eq("tenant_id",tenant).select("phone_id").single();
    if(paused.error)return deny(503);
    const open=await db.from("wa_pilot_messages").select("id").eq("tenant_id",tenant).in("state",["reserved","sent","uncertain"]).limit(1);
    if(open.error||open.data?.length)return deny(409);
    const removed=await db.from("wa_pilot_connections").delete().eq("tenant_id",tenant).eq("enabled",false).eq("connected_at",current.connected_at).select("tenant_id").single();
    return removed.error?deny(409):Response.json({ok:true});
  }
  if(!current.token_box)return deny(409);
  if(action==="process"&&kinds.includes(kind)&&typeof id==="string"){
    const {processTestBooking}=await import("@/lib/whatsapp/worker");
    return await processTestBooking(tenant,id,kind)?Response.json({ok:true}):deny(409);
  }
  if(action==="pause"||action==="enable"){
    if(action==="enable"&&process.env.WHATSAPP_SEND_ENABLED!=="true")return deny();
    const result=await db.from("wa_pilot_connections").update({enabled:action==="enable"}).eq("tenant_id",tenant).eq("connected_at",current.connected_at).neq("token_box","").select("tenant_id").single();
    return result.error?deny(503):Response.json({ok:true});
  }
  if(action!=="sync")return deny();
  const token=connectionToken(tenant,current);
  return await readTemplates(current.waba,token);
 }catch{return deny(502)}
}

async function readTemplates(waba:string,token:string){
  const items=await graph(waba+"/message_templates?fields=name,status,language,category&limit=100",token);
  return Response.json({ok:true,templates:kinds.map(k=>{
    const name=template(k);
    const item=items.data.find((x:{name:string;language:string})=>x.name===name&&x.language==="ro");
    return {name,status:item?.status??"Negăsit în prima pagină",category:item?.category};
  })});
}
