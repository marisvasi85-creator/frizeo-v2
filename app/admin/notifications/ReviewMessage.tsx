"use client";
import {useState} from "react";
const labels:Record<string,string>={
 cooldown:"Meta API verified the test number and confirmed hello_world (en_US) is approved. The test limit is active.",
 sample_warning:"Meta API verified the test number and confirmed hello_world (en_US) is approved. Meta reports billing warning 141006. Only the free hello_world sample can be attempted. No message sent yet.",
 blocked:"Meta reports a sending restriction. No message sent.",
 unverified:"Meta has not confirmed sending availability. No message sent.",
 ready:"Meta verified the test sender and approved template. No message sent yet.",
 accepted:"Request accepted by Cloud API. Delivery unconfirmed. Verify the status in Meta and check WhatsApp.",
 limited:"Test limit reached or unavailable. Check WhatsApp before trying again.",
 template:"The approved hello_world template is unavailable.",
 sender:"The configured sender did not match Meta’s test number.",
 disabled:"Preview configuration unavailable.",
 expired:"Refresh the temporary Meta token.",
 held:"Cloud API assigned a message ID and held the request for quality assessment. Check Meta and WhatsApp. Do not resend.",
 identified:"Cloud API returned a message ID. Delivery is unconfirmed here. Check Meta and WhatsApp. Do not resend.",
 unknown:"Result unconfirmed. Check WhatsApp before retrying."
};
export default function ReviewMessage({suffix}:{suffix:string}){
 const [state,setState]=useState("");
 const [detail,setDetail]=useState("");
 const [busy,setBusy]=useState(false);
 const send=state==="ready"||state==="sample_warning";
 async function run(){
  if(busy)return;
  setBusy(true);setDetail("");
  try{
   const response=await fetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:send?"review-send":"review-check"})});
   const data=await response.json();
   setDetail(data.detail??"");
   setState(Object.hasOwn(labels,data.result)?data.result:"unknown");
  }catch{setState("unknown")}finally{setBusy(false)}
 }
 return <section lang="en" className="space-y-3 rounded-xl border p-5">
  <p className="text-sm font-medium">Frizeo · Demo Barber · App Review</p>
  <h2 className="text-xl font-semibold">WhatsApp Cloud API test</h2>
  <p>From Meta’s test number · To Frizeo Business ending in {suffix}</p>
  <p>Template: hello_world · English (US)</p>
  <p className="text-sm">Separate from salon onboarding. No salon credits used.</p>
  <button type="button" className="rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-60"
    disabled={busy||["accepted","limited","unknown","held","identified"].includes(state)} onClick={run}>
   {busy?(send?"Sending…":"Checking…"):state==="accepted"?"Request accepted":["held","identified"].includes(state)?"Message ID received":send?"Send WhatsApp test message":"Check test sender and template"}
  </button>
  <p role="status">{busy?"":labels[state]} {detail}</p>
 </section>
}
