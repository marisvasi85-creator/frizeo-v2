import {reviewHost} from "./pilotOrigin";
import {allowed} from "./core";

type Graph=(path:string,token:string,body?:object)=>Promise<unknown>;
type Settings={origin:string|null;token?:string;sender?:string;waba?:string;recipient?:string};
export function configured(s:Settings){
 return s.origin==="https://"+reviewHost && !!s.token && /^\d+$/.test(s.sender??"") &&
  /^\d+$/.test(s.waba??"") && !!s.recipient && allowed(s.recipient,s.recipient);
}
export async function reviewMessage(s:Settings,send:boolean,graph:Graph,claim:()=>Promise<boolean>,report:(detail:string)=>void=()=>{}){
 if(!configured(s)||!s.token||!s.recipient)return "disabled";
 const phones=await graph(s.waba+"/phone_numbers?fields=id,display_phone_number",s.token) as
  {data?:Array<{id:string;display_phone_number:string}>};
 if(!phones.data?.some(p=>p.id===s.sender&&p.display_phone_number.replace(/\D/g,"")==="15551587689"))return "sender";
 const templates=await graph(s.waba+"/message_templates?name=hello_world&fields=name,status,language",s.token) as
  {data?:Array<{name:string;status:string;language:string}>};
 if(!templates.data?.some(t=>t.name==="hello_world"&&t.language==="en_US"&&t.status==="APPROVED"))return "template";
 type Health={can_send_message?:string;entities?:Array<{entity_type?:string;can_send_message?:string;errors?:Array<{error_code?:number;error_description?:string;possible_solution?:string}>}>};
 const {health_status:health}=await graph(s.sender+"?fields=health_status",s.token) as {health_status?:Health};
 const entities=health?.entities??[];
 const blocked=entities.filter(e=>e.can_send_message==="BLOCKED");
 const details=entities.filter(e=>e.errors?.length||e.can_send_message==="BLOCKED").map(e=>{
  const entity=["WABA","PHONE_NUMBER","BUSINESS","APP"].includes(e.entity_type??"")?e.entity_type:"Meta";
  const codes=(e.errors??[]).map(x=>x.error_code).filter(Number.isSafeInteger);
  const describe=(text?:string)=>typeof text==="string"?text.replace(/https?:\/\/\S+|[\w+=/-]{26,}|\d{6,}|\S+@\S+/g,"…").slice(0,240):"";
  const reason=(e.errors??[]).filter(x=>!send&&[138024,141006,138025].includes(x.error_code??0)).flatMap(x=>[describe(x.error_description),describe(x.possible_solution)]).filter(Boolean);
  return [entity,...codes,...reason].join(" ");
 });
 // Meta Direct Support confirmed that the free sample does not require billing.
 // This applies only to the verified Meta test pair and this fixed hello_world path.
 const sampleWarning=s.waba==="4589693697949934" && s.sender==="1561747960345780" &&
  health?.can_send_message==="BLOCKED" &&
  entities.some(e=>e.entity_type==="WABA" && e.can_send_message==="BLOCKED" &&
   e.errors?.some(x=>x.error_code===141006)) &&
  entities.every(e=>{
   const codes=e.errors??[];
   if(e.can_send_message==="BLOCKED" && !codes.length)return false;
   if(e.can_send_message!=="AVAILABLE" && e.can_send_message!=="BLOCKED")return false;
   return codes.every(x=>
    (e.entity_type==="WABA" && x.error_code===141006) ||
    (e.entity_type==="PHONE_NUMBER" && x.error_code===138024) ||
    (e.entity_type==="APP" && x.error_code===138025));
  });
 if(!sampleWarning){
  if(details.length)report(details.join(" · "));
  if(blocked.length||health?.can_send_message==="BLOCKED")return "blocked";
  if(health?.can_send_message!=="AVAILABLE")return "unverified";
 }
 if(!send)return sampleWarning?"sample_warning":"ready";
 if(!await claim())return "limited";
 const response=await graph(s.sender+"/messages",s.token,{messaging_product:"whatsapp",
  to:s.recipient.slice(1),type:"template",template:{name:"hello_world",language:{code:"en_US"}}}) as
  {messages?:Array<{id?:string;message_status?:string}>};
 const message=response.messages?.[0];
 if(message?.id&&/^wamid\.[a-zA-Z0-9_+=/-]{20,}$/.test(message.id)){
  report("WAMID …"+message.id.slice(-10));
  if(message.message_status && message.message_status!=="accepted"){
   return message.message_status==="held_for_quality_assessment"?"held":"identified";
  }
 }
 return message?.id?.startsWith("wamid.")&&(!message.message_status||message.message_status==="accepted")?"accepted":"unknown";
}
