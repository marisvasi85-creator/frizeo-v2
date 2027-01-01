import {reviewHost} from "./pilotOrigin";
import {template,type Kind} from "./core";

// This marker is not a bearer token. Real salon connections keep their sealed credentials.
export const systemRef = "env:wa-demo-v1";
export const demoTenant = "5d9862a1-fd85-46f2-9c7e-635e813e067c";
export function systemPilot(origin:string|null,tenant:string,env:Record<string,string|undefined>){
  if(origin!=="https://"+reviewHost || tenant!==demoTenant ||
    env.WHATSAPP_TEST_PHONE_ID!=="1561747960345780" || env.WHATSAPP_TEST_WABA_ID!=="4589693697949934" ||
    !env.WHATSAPP_SYSTEM_USER_TOKEN?.trim()) return null;
  return {phone_id:env.WHATSAPP_TEST_PHONE_ID,waba:env.WHATSAPP_TEST_WABA_ID,token:env.WHATSAPP_SYSTEM_USER_TOKEN.trim()};
}

type MessagingHealth = {
  can_send_message?: string;
  entities?: Array<{entity_type?: string; can_send_message?: string; errors?: Array<{error_code?: number}>}>;
};

export function canSendUtility(health: MessagingHealth | undefined, qa = false) {
  if (health?.can_send_message !== "AVAILABLE" || !Array.isArray(health.entities) || !health.entities.length) return false;
  return health.entities.every(entity => {
    if (entity?.can_send_message !== "AVAILABLE") return false;
    if (entity.errors === undefined) return true;
    // Calling-only warnings on the verified Demo sender never override a messaging block.
    return Array.isArray(entity.errors) && entity.errors.every(error => qa && (
      (entity.entity_type === "PHONE_NUMBER" && error?.error_code === 138024) ||
      (entity.entity_type === "APP" && error?.error_code === 138025)
    ));
  });
}

export function matchesUtility(kind:Kind,item:{name:string;status:string;category:string;language:string;components?:{type:string;text?:string}[]}){
  const body=item.components?.find(c=>c.type==="BODY")?.text;
  return item.name===template(kind) && item.status==="APPROVED" && item.category==="UTILITY" &&
    item.language==="ro" && !!body && body.match(/{{[^{}]+}}/g)?.join(",")==="{{1}},{{2}}" &&
    item.components?.every(c=>c.type==="BODY" || c.type==="FOOTER")===true;
}

// App-level "messages" and the WABA subscription are distinct. Never override a callback.
export async function ensureTestSubscription(
  qa:NonNullable<ReturnType<typeof systemPilot>>, appId:string,
  request:(path:string,token:string,body?:object)=>Promise<unknown>
){
  if(qa.waba!=="4589693697949934" || qa.phone_id!=="1561747960345780" ||
     appId!=="2739556096489113") return false;
  return ensureSubscription(qa.waba,qa.token,appId,request);
}

export async function ensureSubscription(waba:string,token:string,appId:string,
  request:(path:string,token:string,body?:object)=>Promise<unknown>){
  const path=waba+"/subscribed_apps";
  const check=async()=>{
    const result=await request(path,token) as {data?:{whatsapp_business_api_data?:{id?:string}}[];paging?:{next?:string}};
    if(!Array.isArray(result?.data))return null;
    if(result.data.some(a=>a?.whatsapp_business_api_data?.id===appId))return true;
    if(result.paging?.next || result.data.some(a=>!a?.whatsapp_business_api_data?.id))return null;
    return false;
  };
  const existing=await check();
  if(existing!==false)return existing===true;
  const added=await request(path,token,{}) as {success?:boolean};
  return added?.success===true && await check()===true;
}
