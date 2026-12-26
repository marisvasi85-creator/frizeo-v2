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
