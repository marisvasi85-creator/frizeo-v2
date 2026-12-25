"use client";
import {useState} from "react";
import {commercial} from "@/lib/billing/commercial";

export default function TeamControls() {
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function change(action:string,label:string) {
    if (!window.confirm(label+"?")) return;
    setBusy(true);
    try {
      const result=await fetch("/api/billing/seats",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});
      setMessage((await result.json()).message);
    } catch {setMessage("Verifică abonamentul înainte de a reîncerca.");}
    finally {setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border p-5"><h2 className="font-semibold">Locuri Pro · Stripe Test</h2>
    <p>Adăugarea se facturează proporțional acum. Reducerea unui loc liber sau trecerea la Free se aplică la reînnoire.</p>
    <div className="flex flex-wrap gap-3">{Object.entries({add:"Adaugă un loc · "+commercial.extra+" lei/lună",reduce:"Elimină un loc liber",cancel:"Treci la Free"}).map(([action,label])=>
      <button className="rounded border px-3 py-2" key={action} disabled={busy} onClick={()=>change(action,label)}>{label}</button>)}</div>
    <p role="status">{message}</p></section>;
}
