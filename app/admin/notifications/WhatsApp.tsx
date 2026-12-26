"use client";
import {useEffect,useState,useCallback} from "react";
import Script from "next/script";
import {useRouter} from "next/navigation";
type SDK={init:(x:object)=>void;login:(cb:(x:{authResponse?:{code?:string}})=>void,opts:object)=>void};
export default function WhatsApp({config,version,connected,ready}:{config:string;version:string;connected:boolean;ready:boolean}){
 const router=useRouter();
 const [sdk,setSdk]=useState<SDK>();
 const [note,setNote]=useState("");
 const [pending,setPending]=useState(false);
 const [nonce,setNonce]=useState("");
 const [code,setCode]=useState("");
 const [asset,setAsset]=useState<{phone:string;waba:string}>();
 const request=useCallback(async (action:string,extra={})=>{
  try{
   const res=await fetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...extra})});
   if(!res.ok) throw Error();
   const data=await res.json();
   setNote(data.templates?.map((t:{name:string;status:string;category?:string})=>[t.name,t.status,t.category].join(" ")).join("\n")??"Cerere acceptată. Livrarea se verifică separat.");
   router.refresh();
  }catch{setNote("Operațiunea a eșuat. Verifică activele, accesul Meta și configurația de staging.")}
 },[router]);
 useEffect(()=>{
  if(!pending)return;
  function receive(e:MessageEvent){
   if(!["https://www.facebook.com","https://web.facebook.com"].includes(e.origin))return;
   try{
    const msg=typeof e.data==="string"?JSON.parse(e.data):e.data;
    if(msg.type!=="WA_EMBEDDED_SIGNUP")return;
    if(msg.event==="FINISH"||msg.event==="FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"){
      setAsset({phone:msg.data.phone_number_id,waba:msg.data.waba_id});
    }else if(["CANCEL","ERROR"].includes(msg.event)){setPending(false);setNote("Conectare întreruptă.")}
   }catch{}
  }
  window.addEventListener("message",receive);
  const timer=setTimeout(()=>{setPending(false);setNonce("");setNote("Autorizarea a expirat.")},180000);
  return ()=>{clearTimeout(timer);window.removeEventListener("message",receive)};
 },[pending]);
 useEffect(()=>{
  if(!pending||!code||!asset)return;
  setPending(false);setNonce("");setCode("");setAsset(undefined);
  void request("connect",{code,nonce,...asset});
 },[pending,code,asset,nonce,request]);
 return <section className="space-y-3 rounded-xl border p-4">
 <h2 className="font-semibold">WhatsApp Business · {connected?"Cont asociat":"Neconectat"}</h2>
 <p>Confirmări, remindere, anulări și reprogramări de pe numărul salonului. Un credit la livrare. Confirmare automată pentru Frizeo QA fără email, cu SMS oprit și acord explicit. Celelalte teste se trimit manual.</p>
 <p>Ai nevoie de un număr Business eligibil. Meta stabilește dacă poți păstra aplicația prin Coexistence.</p>
 {connected?<><form className="space-y-2" onSubmit={e=>{e.preventDefault();void request("process",Object.fromEntries(new FormData(e.currentTarget)))}}>
 <input required name="id" placeholder="ID programare de test" />
 <select name="kind"><option value="confirmation">Confirmare</option><option value="reminder">Reminder</option><option value="cancelled">Anulare</option><option value="rescheduled">Reprogramare</option></select>
 <button type="submit">Trimite mesaj real de test</button></form>
 <button type="button" onClick={()=>request("enable")}>Activează pilotul</button> <button type="button" onClick={()=>request("sync")}>Verifică șabloanele</button> <button type="button" onClick={()=>request("pause")}>Oprește notificările</button> <button type="button" onClick={()=>request("disconnect")}>Deconectează local</button><p>Revocă separat accesul în Meta. Rezolvă livrările în așteptare înainte de deconectare.</p></>:<>
 {ready&&<Script src="https://connect.facebook.net/en_US/sdk.js" onError={()=>setNote("SDK Meta indisponibil.")} onReady={()=>{
 const fb=(window as Window & {FB?:SDK}).FB;
 fb?.init({appId:"2739556096489113",version,xfbml:false,cookie:false});setSdk(fb);
 }}/>}
 <button type="button" disabled={!sdk||pending} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={()=>{
 if(!nonce){
  void fetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"start"})}).then(r=>r.json()).then(d=>{
   if(!d.nonce)throw Error();
   setNonce(d.nonce);setNote("Continuă în Meta în următoarele 3 minute.");
  }).catch(()=>setNote("Sesiunea nu a putut fi inițiată."));return;
 }
 setPending(true);setAsset(undefined);setCode("");setNote("Așteptăm autorizarea Meta.");
 sdk?.login(r=>{if(r.authResponse?.code)setCode(r.authResponse.code);else{setPending(false);setNote("Autorizare anulată sau refuzată.")}},
 {config_id:config,response_type:"code",override_default_response_type:true,extras:{sessionInfoVersion:"3"}});
 }}>{nonce?"Continuă în Meta":"Conectează WhatsApp Business"}</button>
 {!ready&&<p>Configurarea pilotului Meta este incompletă.</p>}</>}
 <p role="status" className="whitespace-pre-line">{note}</p></section>
}
