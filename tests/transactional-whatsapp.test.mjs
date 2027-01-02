import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {prepareSender,cloudReceipts} from "../lib/notifications/transactional/cloud.ts";
import {planNotice,dispatch,reconcile,events} from "../lib/notifications/transactional/engine.ts";
import {resolveEntitlements,decideEntitlement} from "../lib/billing/entitlements.ts";
const actor={tenant:"a",owner:"u",nonce:"test"};
const session={...actor,expires:100,used:false};
const proof={phoneId:"123",waba:"456",credentialRef:"vault_ref",coexistenceEligible:true};
const sender={...prepareSender(session,actor,proof,true,50),state:"active"};
const n={tenant:"a",booking:"b",barber:"c",recipientRef:"r",revision:"1",language:"ro",event:"confirmation"};
const p={tenant:"a",senders:[sender],entitled:true,consent:{tenant:"a",recipientRef:"r",granted:true,withdrawn:false},
 templates:events.map(event=>({tenant:"a",waba:"456",approved:true,category:"UTILITY",name:event,language:"ro",event})),
 emailAllowed:true,smsAllowed:true,alreadyQueued:[]};
test("signup rejects stale, reused or mismatched sessions and ineligible Coexistence",()=>{
 for(const patch of [{tenant:"b"},{owner:"x"},{nonce:"x"},{expires:50},{used:true}])
   assert.throws(()=>prepareSender({...session,...patch},actor,proof,true,50));
 assert.throws(()=>prepareSender(session,actor,{...proof,coexistenceEligible:false},true,50));
 assert.equal(prepareSender(session,actor,proof,false,50).state,"pending");
});
test("four transactional types, no platform sender, cross-tenant policy or marketing",()=>{
 for(const event of events) assert.equal(planNotice({...n,event},p).route,"whatsapp");
 assert.equal(planNotice({...n,event:"marketing"},p).route,"reject");
 assert.equal(planNotice(n,{...p,tenant:"other"}).route,"reject");
 for(const senders of [[],[sender,sender],[{...sender,tenant:"platform"}],[{...sender,state:"revoked"}]])
   assert.equal(planNotice(n,{...p,senders}).route,"client_email");
 for(const patch of [{category:"MARKETING"},{approved:false},{waba:"0"},{tenant:"b"}])
   assert.equal(planNotice(n,{...p,templates:[{...p.templates[0],...patch}]}).route,"client_email");
 assert.equal(planNotice(n,{...p,consent:null,emailAllowed:false}).route,"client_sms");
 assert.equal(planNotice(n,{...p,consent:null,alreadyQueued:["client_email"]}).route,"none");
 for(const slug of ["free","pro","pro-plus","business","custom"])
   assert.equal(decideEntitlement(resolveEntitlements({slug,status:"active"},true),"whatsapp_transactional").allowed,false);
});
test("recheck consent, never resend on timeout or duplicate reservation",async()=>{
 const actions=[];
 const ledger={reserve:async()=>"reserved",finish:async(t,k,state)=>actions.push(state)};
 let calls=0;
 const transport={send:async()=>{calls++;throw Error("timeout");}};
 let reads=0;
 await dispatch(n,async()=>reads++?{...p,consent:{...p.consent,withdrawn:true}}:p,ledger,transport);
 assert.equal(calls,0);
 assert.equal((await dispatch(n,async()=>p,ledger,transport)).route,"reconcile");
 assert.equal((await dispatch(n,async()=>p,{...ledger,reserve:async()=>"duplicate:reserved"},transport)).route,"none");
 assert.equal(calls,1);
 assert.deepEqual(actions,["released","uncertain"]);
});
test("verified callback resolves tenant via sender, never from payload",async()=>{
 const payload=Buffer.from(JSON.stringify({object:"whatsapp_business_account",entry:[{id:"456",changes:[{field:"messages",
   value:{metadata:{phone_number_id:"123"},statuses:[{id:"m",tenant:"evil",status:"delivered"}]}}]}]}));
 const secret=crypto.randomUUID();
 const signature="sha256="+createHmac("sha256",secret).update(payload).digest("hex");
 await assert.rejects(cloudReceipts(Buffer.from("{}"),signature,secret,async()=>sender));
 assert.deepEqual(await cloudReceipts(payload,signature,secret,async()=>null),[]);
 const [receipt]=await cloudReceipts(payload,signature,secret,async()=>sender);
 assert.equal(receipt.tenant,"a");
 const attempt={...receipt,key:"k",state:"pending"};
 assert.equal(reconcile(attempt,receipt),"settled");
 assert.equal(reconcile(attempt,{...receipt,status:"sent"}),"ignore");
 assert.equal(reconcile({...attempt,state:"settled"},receipt),"ignore");
 assert.equal(reconcile({...attempt,state:"settled"},{...receipt,status:"failed"}),"review");
 assert.equal(reconcile(attempt,{...receipt,tenant:"b"}),"reject");
 assert.equal(reconcile(attempt,{...receipt,status:"failed"}),"released");
});

test("accepted waits for delivery, read replay does not settle twice",async()=>{
 const actions=[];
 const ledger={reserve:async()=>"reserved",finish:async(...args)=>actions.push(args)};
 const pending=await dispatch(n,async()=>p,ledger,{send:async()=>({outcome:"accepted",messageId:"msg"})});
 assert.equal(pending.route,"pending");
 assert.equal(actions.length,0);
 const a={...pending,tenant:n.tenant,waba:sender.waba,phoneId:sender.phoneId,state:"pending"};
 const {applyReceipt}=await import("../lib/notifications/transactional/engine.ts");
 const state=await applyReceipt(a,{...a,status:"delivered"},ledger);
 await applyReceipt({...a,state},{...a,status:"read"},ledger);
 assert.deepEqual(actions,[[n.tenant,pending.key,"settled"]]);
});
