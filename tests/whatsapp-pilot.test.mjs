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
