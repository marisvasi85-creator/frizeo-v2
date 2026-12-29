import test from "node:test";
import assert from "node:assert/strict";
import {reviewHost,reviewBranch,pilotOrigin,acceptsPilotRequest} from "../lib/whatsapp/pilotOrigin.ts";
const env={VERCEL_ENV:"preview",VERCEL_BRANCH_URL:reviewHost,VERCEL_GIT_COMMIT_REF:reviewBranch,
  FRIZEO_3_WHATSAPP_ENABLED:"true",WHATSAPP_REVIEW_PREVIEW:"true",NEXT_PUBLIC_SUPABASE_URL:"https://fanxxytfuhnakfdzwssd.supabase.co"};
const alias="https://"+reviewHost;
test("review requires exact project, branch, environment, flags and alias",()=>{
  assert.equal(pilotOrigin(env),alias);
  for(const field of Object.keys(env)) assert.equal(pilotOrigin({...env,[field]:undefined}),null);
  for(const change of [{VERCEL_ENV:"production"},{VERCEL_BRANCH_URL:reviewHost+".example.org"},
    {VERCEL_GIT_COMMIT_REF:"codex/phase6-commercial"},{FRIZEO_3_CONSUMABLES:"false"},
    {NEXT_PUBLIC_SUPABASE_URL:env.NEXT_PUBLIC_SUPABASE_URL+".example.org"}])
    assert.equal(pilotOrigin({...env,...change}),null);
  assert.equal(pilotOrigin({...env,VERCEL_GIT_COMMIT_REF:"staging"}),"https://staging.frizeo.ro");
});
test("browser writes require both origins, webhook still needs exact host",()=>{
  const req=(url,origin)=>new Request(url,{headers:origin?{origin}:{}});
  assert.ok(acceptsPilotRequest(req(alias,alias),alias));
  assert.ok(!acceptsPilotRequest(req(alias,"https://staging.frizeo.ro"),alias));
  assert.ok(!acceptsPilotRequest(req(alias),alias));
  assert.ok(!acceptsPilotRequest(req(alias,alias),null));
  assert.ok(acceptsPilotRequest(req(alias),alias,true));
  assert.ok(!acceptsPilotRequest(req("https://staging.frizeo.ro"),alias,true));
});

test("review callback accepts the correct challenge only on the canonical alias",async()=>{
  Object.assign(process.env,env,{SUPABASE_SERVICE_ROLE_KEY:"test-only",WHATSAPP_WEBHOOK_VERIFY_TOKEN:"fixture",WHATSAPP_APP_SECRET:"test-only"});
  const {GET,POST}=await import("../app/api/webhooks/whatsapp/route.ts");
  const path="/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=fixture&hub.challenge=12345";
  assert.equal(await GET(new Request(alias+path)).text(),"12345");
  assert.equal(GET(new Request(alias+path.replace("fixture","wrong"))).status,404);
  assert.equal(GET(new Request("https://staging.frizeo.ro"+path)).status,404);
  assert.equal((await POST(new Request(alias+path,{method:"POST",body:"{}"}))).status,403);
});

test("signed deauthorization revalidates the system token and keeps unrelated connections intact",async t=>{
  Object.assign(process.env,env,{SUPABASE_SERVICE_ROLE_KEY:"test-only",WHATSAPP_APP_SECRET:"test-only",
    WHATSAPP_TEST_PHONE_ID:"456",WHATSAPP_TEST_WABA_ID:"123",WHATSAPP_GRAPH_VERSION:"v25.0",
    WHATSAPP_TOKEN_KEY:Buffer.alloc(32,3).toString("base64")});
  const {POST}=await import("../app/api/webhooks/whatsapp/deauthorize/route.ts");
  const {signMetaRequest}=await import("../lib/integrations/meta/signedRequest.ts");
  const {seal,demoTenant}=await import("../lib/whatsapp/meta.ts");
  const {supabaseAdmin}=await import("../lib/supabase/admin.ts");
  const signed=signMetaRequest({user_id:"987"},"test-only");
  const send=(value,host=alias)=>POST(new Request(host+"/api/webhooks/whatsapp/deauthorize",
    {method:"POST",body:new URLSearchParams({signed_request:value})}));
  const updates=[];
  const row={phone_id:"456",waba:"123",token_box:seal("fixture",demoTenant+":456"),connected_at:"2026-12-26"};
  const table={select(){return this},eq(){return this},maybeSingle(){return {data:row}},
    update(change){updates.push(change);Object.assign(row,change);return this}};
  t.mock.method(supabaseAdmin,"from",name=>{assert.equal(name,"wa_pilot_connections");return table});
  let response={data:[{id:"456"}]};
  t.mock.method(globalThis,"fetch",async()=>Response.json(response,{status:response.error?400:200}));
  assert.equal((await send("bad")).status,403);
  assert.equal((await send(signed,"https://staging.frizeo.ro")).status,404);
  assert.equal((await send(signed)).status,200);
  response={error:{code:2}};
  assert.equal((await send(signed)).status,503);
  assert.equal(updates.length,0);
  response={error:{code:190}};
  assert.equal((await send(signed)).status,200);
  assert.equal((await send(signed)).status,200);
  assert.deepEqual(updates,[{enabled:false,token_box:""}]);
});

import {signupExtras,billingMode,pilotTenant,verifiedNumber,grantedScopes,channelBusy} from "../lib/whatsapp/onboarding.ts";
import {demoTenant as demo,systemRef} from "../lib/whatsapp/direct.ts";
test("v4 Coexistence requires Graph verification, unambiguous binding and both grants",()=>{
  assert.equal(signupExtras.version,"v4");
  const phone={id:"456",code_verification_status:"VERIFIED",is_on_biz_app:true,platform_type:"CLOUD_API"};
  assert.equal(verifiedNumber([phone],undefined,true),"456");
  assert.equal(verifiedNumber([phone,{...phone,id:"789"}],undefined,true),null);
  assert.equal(verifiedNumber([phone],"789",false),null);
  for(const field of ["code_verification_status","platform_type","is_on_biz_app"])
    assert.equal(verifiedNumber([{...phone,[field]:undefined}],"456",true),null);
  const scopes=["whatsapp_business_messaging","whatsapp_business_management"].map(permission=>({permission,status:"granted"}));
  assert.ok(grantedScopes(scopes));
  scopes[0].status="declined";
  assert.ok(!grantedScopes(scopes));
});
test("sender, tenant and wallet authorization cannot be interchanged",()=>{
  const tenant="ddd91234-5678-4040-9999-012345678901";
  const config={WHATSAPP_PILOT_TENANTS:tenant,WHATSAPP_DIRECT_SENDERS:tenant+":123:456",
    WHATSAPP_TEST_PHONE_ID:"1561747960345780",WHATSAPP_TEST_WABA_ID:"4589693697949934"};
  assert.ok(pilotTenant(alias,tenant,config));
  assert.ok(!pilotTenant("https://staging.frizeo.ro",tenant,config));
  assert.ok(!pilotTenant(alias,tenant,{}));
  const sender={phone_id:"456",waba:"123",token_box:"encrypted"};
  assert.equal(billingMode(tenant,sender,config),"meta_direct");
  assert.equal(billingMode(demo,sender,config),null);
  assert.equal(billingMode(tenant,{...sender,token_box:systemRef},config),null);
  assert.equal(billingMode(tenant,{...sender,waba:"789"},config),null);
  const testSender={phone_id:config.WHATSAPP_TEST_PHONE_ID,waba:config.WHATSAPP_TEST_WABA_ID,token_box:systemRef};
  assert.equal(billingMode(demo,testSender,config),"qa");
  assert.equal(billingMode(tenant,testSender,config),null);
});
test("prevent double notifications when traditional channels are configured",()=>{
  for(const [kind,prefix] of Object.entries({confirmation:"booking",reminder:"reminder",cancelled:"cancel",rescheduled:"reschedule"})){
    assert.ok(channelBusy(kind,false,null,false));
    assert.ok(channelBusy(kind,false,{[prefix+"_sms_enabled"]:true},true));
    assert.ok(!channelBusy(kind,false,{[prefix+"_sms_enabled"]:true},false));
    assert.ok(channelBusy(kind,true,{[prefix+"_email_enabled"]:true},false));
    assert.ok(!channelBusy(kind,false,{[prefix+"_sms_enabled"]:false},true));
  }
});

test("signed receipts resolve tenant by the exact WABA and phone pair before settlement",async t=>{
  Object.assign(process.env,env,{SUPABASE_SERVICE_ROLE_KEY:"test-only",WHATSAPP_APP_SECRET:"test-only"});
  const {createHmac}=await import("node:crypto");
  const {POST}=await import("../app/api/webhooks/whatsapp/route.ts");
  const {supabaseAdmin}=await import("../lib/supabase/admin.ts");
  const calls=[];
  t.mock.method(supabaseAdmin,"from",name=>{
    assert.equal(name,"wa_pilot_connections");
    const filters={};
    return {select(){return this},eq(k,v){filters[k]=v;return this},
      maybeSingle(){return {data:filters.waba==="123"&&filters.phone_id==="456"?{tenant_id:demo}:null}}};
  });
  t.mock.method(supabaseAdmin,"rpc",async(name,args)=>{calls.push([name,args]);return {data:true}});
  const body=JSON.stringify({object:"whatsapp_business_account",entry:["123","789"].map(id=>({id,changes:[
    {field:"messages",value:{metadata:{phone_number_id:"456"},statuses:[{id:"fixture",status:"delivered"}]}}]}))});
  const signature=createHmac("sha256","test-only").update(body).digest("hex");
  const result=await POST(new Request(alias+"/api/webhooks/whatsapp",{method:"POST",body,headers:{"x-hub-signature-256":"sha256="+signature}}));
  assert.equal(result.status,200);
  assert.deepEqual(calls,[["wa_pilot_status",{p_waba:"123",p_phone:"456",p_id:"fixture",p_state:"delivered"}]]);
});

test("Demo coexistence only replaces a paused test binding on the pilot alias for the authorized number",async()=>{
  const {demoUpgrade,matchesDemoNumber}=await import("../lib/whatsapp/onboarding.ts");
  const c={enabled:false,phone_id:"1561747960345780",waba:"4589693697949934",token_box:systemRef};
  const e={WHATSAPP_TEST_PHONE_ID:c.phone_id,WHATSAPP_TEST_WABA_ID:c.waba,WHATSAPP_TEST_ALLOWLIST:"+407000002181"};
  assert.ok(demoUpgrade(alias,demo,c,e));
  assert.ok(!demoUpgrade(alias,demo,{...c,enabled:true},e));
  assert.ok(!demoUpgrade(alias,demo,{...c,token_box:"other"},e));
  assert.ok(!demoUpgrade(alias,demo,c,{...e,WHATSAPP_SEND_ENABLED:"true"}));
  assert.ok(!demoUpgrade("https://staging.frizeo.ro",demo,c,e));
  const rows=[{id:"12",display_phone_number:"+40 700 000 2181"}];
  assert.ok(matchesDemoNumber(rows,"12",e.WHATSAPP_TEST_ALLOWLIST));
  assert.ok(!matchesDemoNumber(rows,"13",e.WHATSAPP_TEST_ALLOWLIST));
  assert.ok(!matchesDemoNumber(rows,"12","+407000012181"));
});
