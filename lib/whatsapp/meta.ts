import {billingMode,pilotTenant,type Connection} from "./onboarding";
import "server-only";
import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {pilotOrigin} from "./pilotOrigin";
import {template,type Provider} from "./core";
export const appId="2739556096489113";
import {demoTenant,systemPilot,systemRef} from "./direct";
export {demoTenant};
export function connectionToken(tenant:string,c:{token_box:string;phone_id:string;waba:string}){
  if(c.token_box!==systemRef)return unseal(c.token_box,tenant+":"+c.phone_id);
  const qa=systemPilot(origin,tenant,process.env);
  if(!qa || qa.phone_id!==c.phone_id || qa.waba!==c.waba)throw Error("sender_denied");
  return qa.token;
}
export const origin=pilotOrigin(process.env);
export function pilot(){
  return origin!==null;
}
function key(){
  const k=Buffer.from(process.env.WHATSAPP_TOKEN_KEY??"","base64");
  if(k.length!==32) throw Error("key_missing");
  return k;
}
export function seal(token:string,context:string){
  const iv=randomBytes(12), c=createCipheriv("aes-256-gcm",key(),iv);
  c.setAAD(Buffer.from(context));
  const body=Buffer.concat([c.update(token,"utf8"),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),body]).toString("base64");
}
export function unseal(value:string,context:string){
  const b=Buffer.from(value,"base64"),c=createDecipheriv("aes-256-gcm",key(),b.subarray(0,12));
  c.setAAD(Buffer.from(context));c.setAuthTag(b.subarray(12,28));
  return Buffer.concat([c.update(b.subarray(28)),c.final()]).toString();
}
export class MetaRequestError extends Error {
  readonly http:number;
  readonly code:number|null;
  readonly subcode:number|null;
  constructor(http:number,code:number|null,subcode:number|null){
    super(code===190?"meta_invalid_token":"meta_request_failed");
    this.http=http;
    this.code=code;
    this.subcode=subcode;
  }
}

export async function graph(path:string,token?:string,body?:object){
  const version=process.env.WHATSAPP_GRAPH_VERSION;
  if(!pilot()||!/^v\d+\.\d+$/.test(version??"")) throw Error("disabled");
  const res=await fetch("https://graph.facebook.com/"+version+"/"+path,{
    method:body?"POST":"GET",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    body:body?JSON.stringify(body):undefined});
  if(!res.ok){
    const failure=await res.json().catch(()=>null);
    const {code,error_subcode}=failure?.error??{};
    throw new MetaRequestError(res.status,Number.isSafeInteger(code)?code:null,Number.isSafeInteger(error_subcode)?error_subcode:null);
  }
  return res.json();
}
export function cloud(tenant:string,c:Connection,token:string):Provider{
  const phoneId=c.phone_id;
  return {async send({phone,kind,params,key}){
    if(!pilotTenant(origin,tenant,process.env)||!billingMode(tenant,c,process.env)||process.env.WHATSAPP_SEND_ENABLED!=="true") throw Error("sender_denied");
    const result=await graph(phoneId+"/messages",token,{messaging_product:"whatsapp",to:phone.slice(1),
      type:"template",biz_opaque_callback_data:key,template:{name:template(kind),language:{code:"ro"},
      components:[{type:"body",parameters:params.map(text=>({type:"text",text}))}]}});
    const id=result.messages?.[0]?.id;
    if(typeof id!=="string"||!id) throw Error("missing_id");
    return id;
  }};
}
