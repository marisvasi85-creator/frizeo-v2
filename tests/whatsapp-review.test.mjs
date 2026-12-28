import test from "node:test";
import assert from "node:assert/strict";
import {reviewMessage,configured} from "../lib/whatsapp/review.ts";
import {reviewHost} from "../lib/whatsapp/pilotOrigin.ts";
const s={origin:"https://"+reviewHost,token:"fixture",sender:"10",waba:"20",recipient:"+12025550123"};
test("review requires dedicated preview and one recipient",()=>{
 for(const bad of [{origin:null},{origin:"https://staging.frizeo.ro"},{recipient:s.recipient+","+s.recipient},{token:""}])
  assert.equal(configured({...s,...bad}),false);
});
test("no sends during preflight, on sender mismatch or denied claim",async()=>{
 const calls=[];
 const graph=async(path,token,body)=>{
  if(body){calls.push([path,body]);return {messages:[{id:"wamid.example"}]}}
  if(path.includes("health_status"))return {health_status:{can_send_message:"AVAILABLE"}};
  return path.includes("phone_numbers")?{data:[{id:"10",display_phone_number:"+1-555-158-7689"}]}:
   {data:[{name:"hello_world",language:"en_US",status:"APPROVED"}]};
 };
 assert.equal(await reviewMessage(s,false,graph,assert.fail),"ready");
 assert.equal(await reviewMessage({...s,sender:"11"},true,graph,assert.fail),"sender");
 assert.equal(await reviewMessage(s,true,graph,async()=>false),"limited");
 assert.equal(calls.length,0);
 assert.equal(await reviewMessage(s,true,graph,async()=>true),"accepted");
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],"10/messages");
 assert.equal(calls[0][1].to,s.recipient.slice(1));
});

test("blocked and missing health fail before claim, with redacted diagnostic",async()=>{
 for(const health_status of [undefined,{can_send_message:"BLOCKED",entities:[{entity_type:"WABA",can_send_message:"BLOCKED",errors:[{error_code:131031,error_description:"private"}]}]}]){
  let detail="";
  const result=await reviewMessage(s,true,async(path,token,body)=>{
   assert.equal(body,undefined);
   return {health_status,data:[{id:"10",display_phone_number:"15551587689",name:"hello_world",language:"en_US",status:"APPROVED"}]};
  },assert.fail,d=>{detail=d});
  assert.equal(result,health_status?"blocked":"unverified");
  assert.equal(detail,health_status?"WABA 131031":"");
 }
});

test("billing diagnostic is advisory only for Meta's verified free sample pair",async()=>{
 const sample={...s,waba:"4589693697949934",sender:"1561747960345780"};
 const entity=(entity_type,error_code)=>({entity_type,can_send_message:"BLOCKED",errors:[{error_code}]});
 const billing=entity("WABA",141006);
 const known=[billing,entity("PHONE_NUMBER",138024),entity("APP",138025)];
 const calls=[];
 function check(config,entities,send=true,claim=assert.fail){
  return reviewMessage(config,send,async(path,token,body)=>{
   if(body){calls.push(body);return {messages:[{id:"wamid.example"}]}}
   if(path.includes("health_status"))return {health_status:{can_send_message:"BLOCKED",entities}};
   return {data:[{id:config.sender,display_phone_number:"15551587689",name:"hello_world",language:"en_US",status:"APPROVED"}]};
  },claim);
 }
 assert.equal(await check(sample,known,false),"sample_warning");
 assert.equal(await check(sample,known,true,async()=>false),"limited");
 for(const bad of [{sender:"10"},{waba:"20"}])assert.equal(await check({...sample,...bad},known),"blocked");
 for(const other of [entity("WABA",131031),entity("PHONE_NUMBER",141006),entity("APP",999),
  {entity_type:"BUSINESS",can_send_message:"BLOCKED"},{...billing,can_send_message:"UNKNOWN"}])
  assert.equal(await check(sample,[...known,other]),"blocked");
 assert.equal(await check(sample,known.slice(1)),"blocked");
 assert.equal(calls.length,0);
 assert.equal(await check(sample,known,true,async()=>true),"accepted");
 assert.deepEqual(calls,[{messaging_product:"whatsapp",to:s.recipient.slice(1),type:"template",
  template:{name:"hello_world",language:{code:"en_US"}}}]);
});

test("a message ID alone never proves delivery and an unfamiliar status stays private",async()=>{
 for(const [message_status,expected] of [["held_for_quality_assessment","held"],["private_status","identified"],["accepted","accepted"]]){
  let detail="",posts=0;
  const result=await reviewMessage(s,true,async(path,token,body)=>{
   if(body){posts++;return {messages:[{id:"wamid.0123456789ABCDEFGHIJ",message_status}]}}
   if(path.includes("health_status"))return {health_status:{can_send_message:"AVAILABLE"}};
   return {data:[{id:s.sender,display_phone_number:"15551587689",name:"hello_world",language:"en_US",status:"APPROVED"}]};
  },async()=>true,d=>{detail=d});
  assert.equal(posts,1);
  assert.equal(result,expected);
  assert.equal(detail,"WAMID …ABCDEFGHIJ");
 }
});
