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
const controls={enabled:true,consent:true,list:input.phone,reserve:async()=>"reserved",uncertain:async()=>{}};
for(const [name,change] of Object.entries({disabled:{enabled:false},optout:{consent:false},unauthorized:{list:""},duplicate:{reserve:async()=>"duplicate:settled"},empty:{reserve:async()=>"insufficient"}})){
 test(name,async()=>assert.equal(await dispatch(input,{send:assert.fail},{...controls,...change}),null));
}
test("no wildcard",()=>assert.equal(allowed(input.phone,"*"),false));
test("timeout holds credit",async()=>{
 let held=false;
 await assert.rejects(dispatch(input,{send:async()=>{throw Error()}},{...controls,uncertain:async()=>{held=true}}));
 assert.ok(held);
});
