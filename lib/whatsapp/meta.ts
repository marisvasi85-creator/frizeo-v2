import "server-only";
import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {pilotOrigin} from "./pilotOrigin";
import {template,type Provider} from "./core";
export const appId="2739556096489113";
export const demoTenant="5d9862a1-fd85-46f2-9c7e-635e813e067c";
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
export async function graph(path:string,token?:string,body?:object){
  const version=process.env.WHATSAPP_GRAPH_VERSION;
  if(!pilot()||!/^v\d+\.\d+$/.test(version??"")) throw Error("disabled");
  const res=await fetch("https://graph.facebook.com/"+version+"/"+path,{
    method:body?"POST":"GET",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    body:body?JSON.stringify(body):undefined});
  if(!res.ok){
    const failure=await res.json().catch(()=>null);
    throw Error(failure?.error?.code===190?"meta_invalid_token":"meta_request_failed");
  }
  return res.json();
}
export function cloud(phoneId:string,token:string):Provider{
  return {async send({phone,kind,params,key}){
    if(phoneId!==process.env.WHATSAPP_TEST_PHONE_ID||!/^\d+$/.test(phoneId)) throw Error("sender_denied");
    const result=await graph(phoneId+"/messages",token,{messaging_product:"whatsapp",to:phone.slice(1),
      type:"template",biz_opaque_callback_data:key,template:{name:template(kind),language:{code:"ro"},
      components:[{type:"body",parameters:params.map(text=>({type:"text",text}))}]}});
    const id=result.messages?.[0]?.id;
    if(typeof id!=="string"||!id) throw Error("missing_id");
    return id;
  }};
}
