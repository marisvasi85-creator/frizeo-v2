"use client";
import {signupExtras} from "@/lib/whatsapp/onboarding";
import {useRef,useEffect,useState,useCallback} from "react";
import Script from "next/script";
import {useRouter} from "next/navigation";
type SDK={init:(x:object)=>void;login:(cb:(x:{authResponse?:{code?:string}})=>void,opts:object)=>void};
type MetaWindow=Window & {FB?:SDK;fbAsyncInit?:()=>void};
let initialized:SDK|undefined;
export default function WhatsApp({upgrade,config,version,connected,ready,direct,systemBound,permitted,active:enabled}:{upgrade:boolean;permitted:boolean;active:boolean;direct:boolean;systemBound:boolean;config:string;version:string;connected:boolean;ready:boolean}){
 const router=useRouter();
 const [loadScript,setLoadScript]=useState(false);
 const [sdkReady,setSdkReady]=useState(false);
 const [note,setNote]=useState("");
 const [pending,setPending]=useState(false);
 const [starting,setStarting]=useState(false);
 const deadline=useRef(0);
 const active=useRef("");
 const [nonce,setNonce]=useState("");
 const [code,setCode]=useState("");
 const [asset,setAsset]=useState<{phone?:string;waba:string;coexistence:boolean}>();
 const finish=useCallback((message:string)=>{
  active.current="";
  setPending(false);setNonce("");setCode("");setAsset(undefined);setNote(message);
 },[]);
 useEffect(()=>{
  if(!ready||(connected&&!upgrade))return;
  const host=window as MetaWindow;
  const previous=host.fbAsyncInit;
  const timeout=setTimeout(()=>setNote("SDK Meta nu a terminat încărcarea. Reîncarcă pagina."),15000);
  function initialize(){
   const fb=host.FB;
   if(!fb?.login||!fb.init)return;
   clearTimeout(timeout);
   try{
    if(initialized!==fb){
     fb.init({appId:"2739556096489113",version,xfbml:false,cookie:false});
     initialized=fb;
    }
    setSdkReady(true);
    setNote("");
   }catch{setNote("Inițializarea SDK Meta a eșuat.")}
  }
  // The loader exposes a temporary FB object before the bundle is ready.
  host.fbAsyncInit=initialize;
  if(initialized&&host.FB===initialized)initialize();
  else queueMicrotask(()=>{if(host.fbAsyncInit===initialize)setLoadScript(true)});
  return ()=>{
   clearTimeout(timeout);
   if(host.fbAsyncInit===initialize)host.fbAsyncInit=previous;
  };
 },[ready,connected,upgrade,version]);
 const request=useCallback(async (action:string,extra={})=>{
  try{
   const res=await fetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...extra})});
   const data=await res.json();
   if(!res.ok){
    if(action==="bind-system-test"&&data.subscriptionError){
     const {http,code,subcode}=data.subscriptionError;
     setNote("Abonarea la webhook a eșuat. Meta HTTP "+http+" · cod "+(code??"indisponibil")+(subcode?" / "+subcode:""));
     return;
    }
    setNote(({403:"Verifică permisiunile WhatsApp și sesiunea de proprietar.",409:"Verifică asocierea, consimțământul, limita și istoricul înainte de a reîncerca.",422:"Meta nu a confirmat un număr eligibil unic pentru acest cont.",424:"Meta nu a confirmat abonarea la notificările de livrare.",502:"Verifică accesul aplicației în Meta și reia autorizarea dacă a expirat."} as Record<number,string>)[res.status]??"Serviciu indisponibil.");
    return;
   }
   setNote(data.templates?[data.diagnostic,...data.templates.map((t:{name:string;status:string;category?:string})=>[t.name,t.status,t.category].join(" "))].join("\n"):(action==="bind-system-test"?"Expeditor de test asociat. Trimitere oprită.":"Cerere acceptată. Livrarea se verifică separat."));
   router.refresh();
  }catch{setNote("Operațiunea a eșuat. Verifică activele, accesul Meta și configurația de staging.")}
 },[router]);
 useEffect(()=>{
  if(!nonce)return;
  const timer=setTimeout(()=>finish("Sesiunea a expirat. Închide fereastra Meta anterioară și reia conectarea."),Math.max(0,deadline.current-Date.now()));
  return ()=>clearTimeout(timer);
 },[nonce,finish]);
 useEffect(()=>{
  if(!pending)return;
  function receive(e:MessageEvent){
   if(!active.current||Date.now()>=deadline.current||!["https://www.facebook.com","https://web.facebook.com"].includes(e.origin))return;
   try{
    const msg=typeof e.data==="string"?JSON.parse(e.data):e.data;
    if(msg.type!=="WA_EMBEDDED_SIGNUP")return;
    if(msg.event==="FINISH"||msg.event==="FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"){
      setAsset({phone:msg.data.phone_number_id,waba:msg.data.waba_id,coexistence:msg.event==="FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"||msg.data.is_on_biz_app===true});
    }else if(["CANCEL","ERROR"].includes(msg.event)){finish("Conectare întreruptă. Poți relua conectarea.")}
   }catch{}
  }
  window.addEventListener("message",receive);
  return ()=>window.removeEventListener("message",receive);
 },[pending,finish]);
 useEffect(()=>{
  if(!pending||!code||!asset||active.current!==nonce||Date.now()>=deadline.current)return;
  active.current="";
  queueMicrotask(()=>{
    setPending(false);setNonce("");setCode("");setAsset(undefined);
    void request("connect",{code,nonce,...asset});
  });
 },[pending,code,asset,nonce,request]);
 return <section className="space-y-3 rounded-xl border p-4">
 <h2 className="font-semibold">WhatsApp Business · {systemBound?"Expeditor de test Meta":connected?"Cont asociat":"Neconectat"}</h2>
 {direct&&!connected&&<><button type="button" onClick={()=>request("sync")}>Verifică șabloanele de test</button> <button type="button" onClick={()=>request("bind-system-test")}>Asociază expeditorul de test Meta (trimitere oprită)</button></>}
 {systemBound?<p>Număr de test Meta. Niciun număr de salon conectat prin Embedded Signup.</p>:<p>Confirmări, remindere, anulări și reprogramări de pe numărul salonului. În pilot, Meta facturează direct salonul. Frizeo nu scade credite pentru aceste mesaje.</p>}
 <p>Pentru un număr existent alege conectarea aplicației WhatsApp Business în Meta și urmează pașii de pe telefon. Oprește-te dacă Meta cere migrarea sau ștergerea contului. Selectează doar contul salonului.</p>
 {!permitted&&<p>Trimitere suspendată. Verificarea șabloanelor nu trimite mesaje.</p>}
 <p>Doar programări Frizeo QA cu acord explicit și destinatar autorizat. Emailul și SMS-ul configurate au prioritate. Sunt acceptate doar șabloane Utility aprobate în română.</p>
 {connected&&<><form className="space-y-2" onSubmit={e=>{e.preventDefault();void request("process",Object.fromEntries(new FormData(e.currentTarget)))}}>
 <input required name="id" placeholder="ID programare de test" />
 <select name="kind"><option value="confirmation">Confirmare</option><option value="reminder">Reminder</option><option value="cancelled">Anulare</option><option value="rescheduled">Reprogramare</option></select>
 <button disabled={!enabled} type="submit">Trimite mesaj real de test</button></form>
 <button disabled={!permitted||enabled} type="button" onClick={()=>request("enable")}>Activează pilotul</button> <button type="button" onClick={()=>request("sync")}>Verifică șabloanele</button> <button type="button" onClick={()=>request("pause")}>Oprește notificările</button> <button type="button" onClick={()=>request("disconnect")}>Deconectează local</button><p>Revocă separat accesul în Meta. Rezolvă livrările în așteptare înainte de deconectare.</p></>}
 {(!connected||upgrade)&&<>
 {upgrade&&<p>Continuă numai dacă Meta oferă păstrarea aplicației WhatsApp Business pentru numărul terminat în 2181. Trimiterea rămâne oprită.</p>}
 {ready&&loadScript&&<Script src="https://connect.facebook.net/en_US/sdk.js" onError={()=>setNote("SDK Meta indisponibil.")}/>}
 <button type="button" disabled={!sdkReady||pending||starting} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={()=>{
 if(!nonce){
  setStarting(true);deadline.current=Date.now()+600000;
  void fetch("/api/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"start"})}).then(r=>r.json()).then(d=>{
   if(!d.nonce||Date.now()>=deadline.current)throw Error();
   setNonce(d.nonce);setNote("Apasă acum „Continuă în Meta”. Sesiunea durează cel mult 10 minute.");
  }).catch(()=>setNote("Sesiunea nu a putut fi inițiată.")).finally(()=>setStarting(false));return;
 }
 const sdk=(window as MetaWindow).FB;
 if(!sdk||sdk!==initialized){finish("SDK Meta s-a schimbat. Reîncarcă pagina.");return}
 if(Date.now()>=deadline.current){finish("Sesiune expirată. Reia conectarea.");return}
 active.current=nonce;
 setPending(true);setAsset(undefined);setCode("");
 setNote("Finalizează autorizarea în fereastra Meta. Dacă nu apare, verifică dacă browserul permite ferestre pop-up pentru acest site.");
 try{
  sdk.login(r=>{
   if(active.current!==nonce||Date.now()>=deadline.current)return;
   if(r.authResponse?.code){setCode(r.authResponse.code);setNote("Meta a autorizat accesul. Așteptăm datele contului WhatsApp.")}
   else finish("Autorizare anulată sau refuzată.");
  },{config_id:config,response_type:"code",override_default_response_type:true,extras:signupExtras});
 }catch{finish("SDK-ul Meta nu a putut porni autorizarea. Reîncarcă pagina și încearcă din nou.")}
 }}>{starting?"Pregătim sesiunea…":nonce?"Continuă în Meta":upgrade?"Verifică opțiunea Coexistence":"Conectează WhatsApp Business"}</button>
 {pending&&<button type="button" className="ml-2 underline" onClick={()=>finish("Închide fereastra Meta anterioară înainte să reiei conectarea.")}>Anulează autorizarea</button>}
 {!ready&&<p>Configurarea pilotului Meta este incompletă.</p>}</>}
 <p role="status" className="whitespace-pre-line">{note}</p></section>
}
