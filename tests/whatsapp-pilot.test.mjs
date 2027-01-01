import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {dispatch,signature,template,allowed} from "../lib/whatsapp/core.ts";
test("signature covers raw bytes",()=>{
 const raw=Buffer.from("payload");
 const h="sha256="+createHmac("sha256","test").update(raw).digest("hex");
 assert.ok(signature(raw,h,"test"));
 assert.ok(!signature(Buffer.from("other"),h,"test"));
 assert.ok(!signature(raw,null,"test"));
 assert.ok(!signature(raw,h,""));
});
test("no marketing",()=>assert.throws(()=>template("marketing")));
const input={phone:"+40000000000",key:"test",kind:"confirmation",params:[]};
const notice={tenant:"t",barber:"b",booking:"id",recipientRef:"r",revision:"slot",language:"ro",event:"confirmation"};
const policy={tenant:"t",entitled:true,senders:[{tenant:"t",barber:null,waba:"w",phoneId:"p",state:"active",credentialRef:"ref"}],
 templates:[{tenant:"t",waba:"w",name:template("confirmation"),event:"confirmation",language:"ro",category:"UTILITY",approved:true}],
 consent:{tenant:"t",recipientRef:"r",granted:true},alreadyQueued:[]};
const controls={notice,load:async()=>policy,list:input.phone,reserve:async()=>"reserved",finish:async()=>{}};
for(const [name,change] of Object.entries({disabled:{load:async()=>({...policy,entitled:false})},optout:{load:async()=>({...policy,consent:null})},unauthorized:{list:""},duplicate:{reserve:async()=>"duplicate:settled"},empty:{reserve:async()=>"insufficient"}})){
 test(name,async()=>assert.equal(await dispatch(input,{send:assert.fail},{...controls,...change}),null));
}
test("no wildcard",()=>assert.equal(allowed(input.phone,"*"),false));
test("timeout holds credit",async()=>{
 let held=false;
 await assert.rejects(dispatch(input,{send:async()=>{throw Error()}},{...controls,finish:async state=>{held=state==="uncertain"}}));
 assert.ok(held);
});

test("withdrawal after claim releases without contacting provider",async()=>{
 let claimed=false,finished;
 const result=await dispatch(input,{send:assert.fail},{...controls,
   load:async()=>claimed?{...policy,consent:null}:policy,
   reserve:async()=>{claimed=true;return "reserved"},
   finish:async state=>{finished=state}});
 assert.equal(result,null);
 assert.equal(finished,"released");
});

import {metaResponse, WhatsAppAttemptError} from "../lib/whatsapp/failure.ts";

const privateText = "Alice Example +40000000000 alice@example.invalid EAAPrivateToken123";
const rejection = {error:{message:"(#100) Invalid parameter: " + privateText,
 code:100,error_subcode:2494010,fbtrace_id:"Trace_aB1234"}};
function response(status, data, headers={}) {
 return async()=>new Response(JSON.stringify(data),{status,headers});
}

for(const [name,request,category] of [
 ["explicit rejection", response(400,rejection,{"x-fb-request-id":"Req_testX10"}),"rejected"],
 ["transient", response(400,{error:{...rejection.error,is_transient:true}}),"uncertain"],
 ["server error",response(503,rejection),"uncertain"],
 ["request timeout status",response(408,rejection),"uncertain"],
 ["conflicting acknowledgement",response(400,{...rejection,messages:[{id:"wamid.example"}]}),"uncertain"],
 ["rate limiting",response(429,rejection),"uncertain"],
 ["unknown response",response(400,{error:{message:privateText}}),"uncertain"],
 ["missing id",response(200,{messages:[{}]}),"uncertain"],
 ["invalid id",response(200,{messages:[{id:privateText}]}),"uncertain"],
 ["not JSON",async()=>new Response(privateText,{status:502}),"uncertain"],
 ["timeout",async()=>{throw new DOMException(privateText,"TimeoutError")},"timeout"],
 ["network failure",async()=>{throw new TypeError(privateText)},"network"]
]) test("Meta QA: "+name,async t=>{
 const logs=t.mock.method(console,"warn",()=>{});
 const states=[];
 let calls=0;
 const provider={send:async()=>{
   calls++;
   const body=await metaResponse(request,"EAAPrivateToken123",true);
   return body.messages[0].id;
 }};
 await assert.rejects(dispatch(input,provider,{...controls,finish:async s=>states.push(s)}),
   e=>e instanceof WhatsAppAttemptError && e.message==="whatsapp_"+category);
 assert.equal(calls,1);
 assert.deepEqual(states,[category==="rejected"?"released":"uncertain"]);
 assert.equal(logs.mock.calls.length,1);
 const [label,record]=logs.mock.calls[0].arguments;
 assert.equal(label,"wa_meta_failure");
 assert.equal(record.category,category);
 assert.ok(record.requestId);
 assert.doesNotMatch(JSON.stringify(record),/Alice|Example|40000000000|@|PrivateToken/i);
 if(category==="rejected")assert.deepEqual(record,{category,http:400,code:100,subcode:2494010,
   message:"Invalid parameter",requestId:"Req_testX10",traceId:"Trace_aB1234"});
});

test("Meta QA: unsafe trace and header identifiers are never logged",async t=>{
 const logs=t.mock.method(console,"warn",()=>{});
 await assert.rejects(metaResponse(response(403,{error:{message:privateText,code:190,fbtrace_id:"EAAPrivateToken123"}},
   {"x-fb-request-id":"phone40000000000","x-request-id":"SomePrivateToken"}),"SomePrivateToken",true),/meta_invalid_token/);
 const record=logs.mock.calls[0].arguments[1];
 assert.match(record.requestId,/^local-/);
 assert.equal(record.traceId,null);
 assert.doesNotMatch(JSON.stringify(record),/PrivateToken|Alice|40000000000/);
});

test("Meta QA: acceptance waits for receipt and does not settle",async t=>{
 const logs=t.mock.method(console,"warn",()=>{});
 const request=response(200,{messages:[{id:"wamid.example"}]});
 const result=await dispatch(input,{send:async()=>(await metaResponse(request,undefined,true)).messages[0].id},
   {...controls,finish:assert.fail});
 assert.equal(result,"wamid.example");
 assert.equal(logs.mock.calls.length,0);
});
