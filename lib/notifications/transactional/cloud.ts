import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import type {Sender,Receipt} from "./engine";

export type SignupSession={tenant:string;owner:string;nonce:string;expires:number;used:boolean};
export type OwnershipProof={waba:string;phoneId:string;credentialRef:string;coexistenceEligible:boolean};
export interface CloudAdmin {
  // Server-side code exchange and Graph ownership verification. No browser IDs are trusted.
  exchange(code:string):Promise<OwnershipProof>;
  subscribe(waba:string,credentialRef:string):Promise<void>;
  revoke(credentialRef:string):Promise<void>;
}

export function prepareSender(session:SignupSession,actor:{tenant:string;owner:string;nonce:string},
  proof:OwnershipProof,coexistence:boolean,now=Date.now()):Sender {
  if (!session.nonce || session.used || !Number.isFinite(session.expires) || session.expires<=now ||
      !actor.owner || !actor.tenant || actor.owner!==session.owner || actor.tenant!==session.tenant ||
      session.nonce!==actor.nonce || !/^[0-9]+$/.test(proof.waba) || !/^[0-9]+$/.test(proof.phoneId) ||
      !proof.credentialRef || (coexistence && !proof.coexistenceEligible)) throw Error("invalid_signup");
  return {tenant:session.tenant,barber:null,waba:proof.waba,phoneId:proof.phoneId,
    credentialRef:proof.credentialRef,state:"pending"};
}

export async function cloudReceipts(raw:Buffer,signature:string,secret:string,
  resolve:(waba:string,phoneId:string)=>Promise<Sender|null>):Promise<Receipt[]> {
  if (!secret || !/^sha256=[0-9a-f]{64}$/.test(signature) ||
      !timingSafeEqual(createHmac("sha256",secret).update(raw).digest(),Buffer.from(signature.slice(7),"hex")))
    throw Error("invalid_signature");
  const payload=JSON.parse(raw.toString("utf8"));
  if (payload?.object!=="whatsapp_business_account") throw Error("invalid_object");
  const receipts:Receipt[]=[];
  for(const entry of payload.entry) for(const change of entry.changes) {
    if(change.field!=="messages" || !change.value?.statuses) continue;
    const phone=change.value.metadata?.phone_number_id;
    if(typeof phone!=="string" || typeof entry.id!=="string") continue;
    const sender=await resolve(entry.id,phone);
    if(!sender || sender.phoneId!==phone || sender.waba!==entry.id || !sender.tenant) continue;
    for(const s of change.value.statuses) {
      if(typeof s.id==="string" && s.id && ["sent","delivered","read","failed"].includes(s.status))
        receipts.push({tenant:sender.tenant,waba:entry.id,phoneId:phone,messageId:s.id,status:s.status});
    }
  }
  return receipts;
}
