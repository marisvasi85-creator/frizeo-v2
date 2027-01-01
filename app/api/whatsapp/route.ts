import {demoUpgrade,matchesDemoNumber,billingMode,grantedScopes,idOK,pilotTenant,verifiedNumber} from "@/lib/whatsapp/onboarding";
import {canSendUtility,ensureSubscription,matchesUtility,systemPilot,systemRef,ensureTestSubscription} from "@/lib/whatsapp/direct";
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
 if(!pilotTenant(origin,tenant,process.env)||(tenant===demoTenant&&!demo)) return deny();
 try {
  const {action,code,phone:requestedPhone,waba,id,kind,nonce,coexistence}=await req.json();
  const {data:current,error}=await db.from("wa_pilot_connections").select("*").eq("tenant_id",tenant).maybeSingle();
  if(error) return deny(503);
  if(action==="review-send"||action==="review-check"){
   if(tenant!==demoTenant||!demo||(current&&current.token_box!==systemRef))return deny();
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
  if(action==="sync"&&!current){
   const qa=systemPilot(origin,tenant,process.env);
   if(!qa)return deny();
   return await readTemplates(qa.waba,qa.phone_id,qa.token,true);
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
  const upgrade=demoUpgrade(origin,tenant,current,process.env);
  if(upgrade && (action==="start"||action==="connect")){
    const open=await db.from("wa_pilot_messages").select("id").eq("tenant_id",tenant).in("state",["reserved","sent","uncertain"]).limit(1);
    if(open.error||open.data?.length)return deny(409);
  }
  if(action==="start"&&(!current||upgrade)){
   const value=crypto.randomUUID();
   const saved=await db.from("wa_pilot_signup").upsert({tenant_id:tenant,owner_id:auth.user.id,nonce:value,expires:new Date(Date.now()+600000).toISOString()});
   return saved.error?deny(503):Response.json({nonce:value});
  }
  if(action==="connect"){
   if(typeof nonce!=="string"||!/^[-a-f0-9]{36}$/.test(nonce))return deny();
   const {data:session}=await db.from("wa_pilot_signup").delete().eq("tenant_id",tenant).eq("owner_id",auth.user.id).eq("nonce",nonce).gt("expires",new Date().toISOString()).select("*").maybeSingle();
   if(!session)return deny();
   const secret=process.env.WHATSAPP_APP_SECRET;
   if((current&&!upgrade)||!secret||!code||typeof code!=="string"||code.length>4096||!idOK(waba)||
     waba==="4589693697949934"||typeof coexistence!=="boolean")return deny();
   const {access_token:token}=await graph("oauth/access_token",undefined,{client_id:appId,client_secret:secret,code});
   if(!token||typeof token!=="string")return deny();
   const [scopes,numbers]=await Promise.all([
     graph("me/permissions",token),
     graph(waba+"/phone_numbers?fields=id,display_phone_number,code_verification_status,is_on_biz_app,platform_type&limit=100",token)
   ]);
   if(!grantedScopes(scopes.data))return deny(403);
   if(!requestedPhone && numbers.paging?.next)return deny(422);
   const phone=verifiedNumber(numbers.data,requestedPhone,upgrade||coexistence);
   if(!phone||phone==="1561747960345780")return deny(422);
   if(upgrade&&!matchesDemoNumber(numbers.data,phone,process.env.WHATSAPP_TEST_ALLOWLIST))return deny(422);
   prepareSender({tenant,owner:session.owner_id,nonce:session.nonce,expires:Date.parse(session.expires),used:false},
    {tenant,owner:auth.user.id,nonce},{waba,phoneId:phone,credentialRef:tenant,coexistenceEligible:upgrade||coexistence},upgrade||coexistence);
   const box=seal(token,tenant+":"+phone);
   const existing=await db.from("wa_pilot_connections").select("tenant_id").or("waba.eq."+waba+",phone_id.eq."+phone).limit(1);
   if(existing.error||existing.data?.length)return deny(409);
   if(!await ensureSubscription(waba,token,appId,graph))return deny(424);
   const values={phone_id:phone,waba,token_box:box,enabled:false};
   // Compare and swap only the paused test marker. No Meta logout, deregistration or migration.
   const result=upgrade
     ?await db.from("wa_pilot_connections").update({...values,connected_at:new Date().toISOString()})
       .eq("tenant_id",tenant).eq("connected_at",current.connected_at).eq("token_box",systemRef)
       .eq("enabled",false).eq("phone_id",current.phone_id).eq("waba",current.waba).select("tenant_id").single()
     :await db.from("wa_pilot_connections").insert({tenant_id:tenant,...values});
   if(result.error) return deny(503);
   return Response.json({ok:true});
  }
  if(!current)return deny();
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
    if(action==="enable"&&(process.env.WHATSAPP_SEND_ENABLED!=="true"||!billingMode(tenant,current,process.env)))return deny();
    const result=await db.from("wa_pilot_connections").update({enabled:action==="enable"}).eq("tenant_id",tenant).eq("connected_at",current.connected_at).neq("token_box","").select("tenant_id").single();
    return result.error?deny(503):Response.json({ok:true});
  }
  if(action!=="sync")return deny();
  const token=connectionToken(tenant,current);
  return await readTemplates(current.waba,current.phone_id,token,billingMode(tenant,current,process.env)==="qa");
 }catch{return deny(502)}
}

async function readTemplates(waba:string,phone:string,token:string,qa:boolean){
  const check=await graph(phone+"?fields=health_status",token).catch(()=>null);
  const health=check?.health_status;
  const billingBlocked=health?.entities?.some((e:{errors?:{error_code:number}[]})=>
    e.errors?.some(x=>x.error_code===141006));
  const diagnostic=canSendUtility(health,qa)?"Meta permite trimiterea de pe număr.":billingBlocked?
    "Meta 141006 · verifică facturarea contului WhatsApp. Mesajele Utility sunt blocate.":
    "Disponibilitatea numărului nu a fost confirmată. Trimitere blocată.";
  const templates=await Promise.all(kinds.map(async kind=>{
    const name=template(kind);
    const items=await graph(waba+"/message_templates?fields=name,status,language,category,components&name="+name+"&limit=100",token);
    const item=items.data?.find((x:{name:string;language:string})=>x.name===name&&x.language==="ro");
    const usable=!!item&&matchesUtility(kind,item);
    return {name,status:item?.status==="APPROVED"&&!usable?"Incompatibil":item?.status??"Lipsește pe acest cont",category:item?.category,usable};
  }));
  return Response.json({ok:true,templates,diagnostic},{headers:{"Cache-Control":"no-store"}});
}
