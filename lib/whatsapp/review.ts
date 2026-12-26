import {reviewHost} from "./pilotOrigin";
import {allowed} from "./core";

type Graph=(path:string,token:string,body?:object)=>Promise<unknown>;
type Settings={origin:string|null;token?:string;sender?:string;waba?:string;recipient?:string};
export function configured(s:Settings){
 return s.origin==="https://"+reviewHost && !!s.token && /^\d+$/.test(s.sender??"") &&
  /^\d+$/.test(s.waba??"") && !!s.recipient && allowed(s.recipient,s.recipient);
}
export async function reviewMessage(s:Settings,send:boolean,graph:Graph,claim:()=>Promise<boolean>){
 if(!configured(s)||!s.token||!s.recipient)return "disabled";
 const phones=await graph(s.waba+"/phone_numbers?fields=id,display_phone_number",s.token) as
  {data?:Array<{id:string;display_phone_number:string}>};
 if(!phones.data?.some(p=>p.id===s.sender&&p.display_phone_number.replace(/\D/g,"")==="15551587689"))return "sender";
 const templates=await graph(s.waba+"/message_templates?name=hello_world&fields=name,status,language",s.token) as
  {data?:Array<{name:string;status:string;language:string}>};
 if(!templates.data?.some(t=>t.name==="hello_world"&&t.language==="en_US"&&t.status==="APPROVED"))return "template";
 if(!send)return "ready";
 if(!await claim())return "limited";
 const response=await graph(s.sender+"/messages",s.token,{messaging_product:"whatsapp",
  to:s.recipient.slice(1),type:"template",template:{name:"hello_world",language:{code:"en_US"}}}) as
  {messages?:Array<{id?:string;message_status?:string}>};
 const message=response.messages?.[0];
 return message?.id?.startsWith("wamid.")&&(!message.message_status||message.message_status==="accepted")?"accepted":"unknown";
}
