import test from "node:test";
import assert from "node:assert/strict";
import {demoTenant, systemPilot, canSendUtility, matchesUtility} from "../lib/whatsapp/direct.ts";
import {reviewHost} from "../lib/whatsapp/pilotOrigin.ts";
import {kinds,template} from "../lib/whatsapp/core.ts";

test("system credential requires the exact preview, Demo Barber and both test assets",()=>{
 const env={WHATSAPP_TEST_PHONE_ID:"1561747960345780",WHATSAPP_TEST_WABA_ID:"4589693697949934",WHATSAPP_SYSTEM_USER_TOKEN:"fake"};
 const origin="https://"+reviewHost;
 assert.equal(systemPilot(origin,demoTenant,env).token,"fake");
 for(const key of Object.keys(env))assert.equal(systemPilot(origin,demoTenant,{...env,[key]:" "}),null);
 assert.equal(systemPilot(origin,"another",env),null);
 for(const other of [null,"https://staging.frizeo.ro","https://frizeo.ro",origin+".invalid"])
   assert.equal(systemPilot(other,demoTenant,env),null);
});
test("no billing exception for transactional messages",()=>{
 const ok={can_send_message:"AVAILABLE"};
 assert.ok(canSendUtility({...ok,entities:[ok]}));
 for(const state of [null,{},ok,{...ok,entities:[]},{...ok,entities:[{...ok,errors:[{error_code:141006}]}]},
   {...ok,entities:[{can_send_message:"BLOCKED"}]},{can_send_message:"BLOCKED",entities:[ok]}])
   assert.equal(canSendUtility(state),false);
});
for(const kind of kinds)test("Romanian Utility contract: "+kind,()=>{
 const item={name:template(kind),language:"ro",category:"UTILITY",status:"APPROVED",components:[{type:"BODY",text:"Data {{1}}, ora {{2}}."}]};
 assert.ok(matchesUtility(kind,item));
 for(const changes of [{name:"hello_world"},{language:"en_US"},{category:"MARKETING"},{status:"PENDING"},
  {components:[{type:"BODY",text:"{{2}} {{1}}"}]},{components:undefined}])
   assert.equal(matchesUtility(kind,{...item,...changes}),false);
});

import {ensureTestSubscription} from "../lib/whatsapp/direct.ts";
const qa={phone_id:"1561747960345780",waba:"4589693697949934",token:"fixture"};
const id="2739556096489113";
const bound={data:[{whatsapp_business_api_data:{id}}]};
test("WABA subscription is idempotent and requires positive readback",async()=>{
 const calls=[];
 const replies=[{data:[]},{success:true},bound,bound];
 const api=async(path,token,body)=>{
  assert.equal(path,qa.waba+"/subscribed_apps");
  assert.equal(token,qa.token);
  calls.push(body);
  return replies.shift();
 };
 assert.equal(await ensureTestSubscription(qa,id,api),true);
 assert.equal(await ensureTestSubscription(qa,id,api),true);
 assert.deepEqual(calls,[undefined,{},undefined,undefined]);
});
test("no subscription on foreign assets or incomplete Graph results",async()=>{
 for(const key of ["phone_id","waba"])
  assert.equal(await ensureTestSubscription({...qa,[key]:"other"},id,assert.fail),false);
 assert.equal(await ensureTestSubscription(qa,"other",assert.fail),false);
 for(const result of [{},{data:[{}]},{data:[],paging:{next:"more"}}])
  assert.equal(await ensureTestSubscription(qa,id,async(p,t,body)=>{assert.equal(body,undefined);return result}),false);
});
test("a successful POST alone never binds the test sender",async()=>{
 assert.equal(await ensureTestSubscription(qa,id,async(p,t,body)=>body?{success:true}:{data:[]}),false);
});

test("only Demo QA tolerates calling warnings when messaging is available everywhere",()=>{
 const available={can_send_message:"AVAILABLE"};
 const phone={...available,entity_type:"PHONE_NUMBER",errors:[{error_code:138024}]};
 const app={...available,entity_type:"APP",errors:[{error_code:138025}]};
 const health={...available,entities:[phone,app,{...available,entity_type:"WABA"}]};
 assert.equal(canSendUtility(health,true),true);
 assert.equal(canSendUtility(health,false),false);
 assert.equal(canSendUtility({...health,can_send_message:"BLOCKED"},true),false);
 for(const bad of [{...phone,can_send_message:"BLOCKED"},{...app,can_send_message:undefined},
  {...phone,entity_type:"APP"},{...app,entity_type:"WABA"},null,{...app,errors:[null]},
  ...[141006,131031,999].map(error_code=>({...phone,errors:[...phone.errors,{error_code}]}))])
  assert.equal(canSendUtility({...health,entities:[...health.entities,bad]},true),false);
});
