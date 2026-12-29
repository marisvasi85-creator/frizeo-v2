import {demoTenant, systemRef} from "./direct";
import {reviewHost} from "./pilotOrigin";
import type {Kind} from "./core";

type Env=Record<string,string|undefined>;
export const signupExtras={version:"v4",featureType:"whatsapp_business_app_onboarding",sessionInfoVersion:"3"};
export const idOK=(id:unknown):id is string=>typeof id==="string"&&/^[1-9]\d{0,24}$/.test(id);

export function pilotTenant(origin:string|null,tenant:string,env:Env){
  if(!origin||!tenant)return false;
  return tenant===demoTenant || (origin==="https://"+reviewHost &&
    /^[\da-f-]{36}$/i.test(tenant) && env.WHATSAPP_PILOT_TENANTS?.split(",").map(x=>x.trim()).includes(tenant)===true);
}
export type Connection={waba:string;phone_id:string;token_box:string};
export function billingMode(tenant:string,c:Connection,env:Env){
  if(!idOK(c.waba)||!idOK(c.phone_id)||!c.token_box)return null;
  if(c.token_box===systemRef)return tenant===demoTenant && c.waba==="4589693697949934" &&
    c.phone_id==="1561747960345780" && env.WHATSAPP_TEST_PHONE_ID===c.phone_id &&
    env.WHATSAPP_TEST_WABA_ID===c.waba ? "qa" : null;
  if(c.waba==="4589693697949934"||c.phone_id==="1561747960345780")return null;
  return env.WHATSAPP_DIRECT_SENDERS?.split(",").map(x=>x.trim()).includes([tenant,c.waba,c.phone_id].join(":"))?"meta_direct":null;
}
type Phone={id:string;code_verification_status?:string;is_on_biz_app?:boolean;platform_type?:string};
export function verifiedNumber(numbers:Phone[],phone:unknown,coexist:boolean){
  if(!Array.isArray(numbers)||(!idOK(phone)&&!(coexist&&phone==null&&numbers.length===1)))return null;
  const matches=numbers.filter(n=>n.id===phone || phone==null);
  const n=matches[0];
  if(matches.length!==1||!idOK(n?.id)||n.code_verification_status!=="VERIFIED"||
     n.platform_type!=="CLOUD_API" || (coexist && n.is_on_biz_app!==true))return null;
  return n.id;
}
export function grantedScopes(data:{permission:string;status:string}[]){
  return Array.isArray(data)&&["whatsapp_business_management","whatsapp_business_messaging"]
    .every(p=>data.some(row=>row.permission===p&&row.status==="granted"));
}
export function channelBusy(kind:Kind,hasEmail:boolean,settings:Record<string,unknown>|null,smsEntitled:boolean){
  if(!settings)return true;
  const prefix={confirmation:"booking",reminder:"reminder",cancelled:"cancel",rescheduled:"reschedule"}[kind];
  return (smsEntitled && settings[prefix+"_sms_enabled"]===true) ||
    (hasEmail && settings[prefix+"_email_enabled"]!==false);
}

// Demo's existing authorized QA recipient is the only permitted Coexistence sender.
// The destination allowlist changes separately, after the owner confirms the link.
export function demoUpgrade(origin:string|null,tenant:string,c:(Connection & {enabled:boolean})|null,env:Env){
  return origin==="https://"+reviewHost && tenant===demoTenant && !!c && c.enabled===false &&
    billingMode(tenant,c,env)==="qa" && env.WHATSAPP_SEND_ENABLED!=="true" &&
    /^\+407\d{4}2181$/.test(env.WHATSAPP_TEST_ALLOWLIST??"");
}
export function matchesDemoNumber(rows:{id:string;display_phone_number?:string}[],id:string,expected?:string){
  const value=rows.find(n=>n.id===id)?.display_phone_number;
  return !!expected && typeof value==="string" && "+"+value.replace(/\D/g,"")===expected;
}
