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
