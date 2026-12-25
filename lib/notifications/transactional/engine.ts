export const events = ["confirmation","reminder","cancellation","reschedule"] as const;
export type EventKind = typeof events[number];
export type Sender = {
  tenant: string; barber: string | null; waba: string; phoneId: string;
  state: "pending" | "active" | "revoked"; credentialRef: string;
};
type Template = { tenant:string; waba:string; event:EventKind; language:string;
  name:string; approved:boolean; category:"UTILITY"|"MARKETING" };
export type Notice = {
  tenant:string; barber:string; booking:string; event:EventKind;
  // Stable booking revision or reminder slot, never a retry counter.
  revision:string; recipientRef:string; language:string;
};
export type Policy = {
  tenant:string; entitled:boolean; senders:Sender[]; templates:Template[];
  consent:{tenant:string;recipientRef:string;granted:boolean;withdrawn:boolean}|null;
  smsAllowed:boolean; emailAllowed:boolean; alreadyQueued:("client_email"|"client_sms")[];
};

export function fallback(p:Policy) {
  if (p.alreadyQueued.length) return "none";
  if (p.emailAllowed) return "client_email";
  return p.smsAllowed ? "client_sms" : "none";
}

export function planNotice(n:Notice,p:Policy) {
  if (!n.tenant || n.tenant!==p.tenant || !n.booking || !n.revision || !n.recipientRef ||
      !events.includes(n.event)) return {route:"reject"} as const;
  const consent=p.consent;
  const primary=p.senders.filter(s=>s.tenant===n.tenant && s.barber===null && s.state==="active");
  const sender=primary[0];
  if (!p.entitled || !consent?.granted || consent.withdrawn || consent.tenant!==n.tenant ||
      consent.recipientRef!==n.recipientRef || primary.length!==1 || !sender.phoneId ||
      !sender.waba || !sender.credentialRef) return {route:fallback(p)} as const;
  const templates=p.templates.filter(t=>t.tenant===n.tenant && t.waba===sender.waba &&
    t.approved && t.event===n.event && t.language===n.language && t.category==="UTILITY");
  if (templates.length!==1 || !templates[0].name) return {route:fallback(p)} as const;
  return {route:"whatsapp",sender,template:templates[0],
    key:JSON.stringify(["booking",n.tenant,n.booking,n.event,n.revision])} as const;
}

type Plan=Extract<ReturnType<typeof planNotice>,{route:"whatsapp"}>;
export interface Transport {
  send(notice:Notice, plan:Plan):Promise<{outcome:"accepted";messageId:string}|
    {outcome:"rejected"|"unknown"}>;
}
export type Ledger={
  reserve(tenant:string,key:string):Promise<string>;
  finish(tenant:string,key:string,state:"released"|"settled"|"uncertain"):Promise<unknown>;
};

// The caller owns a durable outbox claim. No network adapter is registered yet.
export async function dispatch(n:Notice,load:()=>Promise<Policy>,ledger:Ledger,transport:Transport) {
  const policy=await load();
  const plan=planNotice(n,policy);
  if (plan.route!=="whatsapp") return plan;
  const result=await ledger.reserve(n.tenant,plan.key);
  if (result==="insufficient") return {route:fallback(policy)};
  if (result!=="reserved") return {route:"none"};
  const current=await load();
  const checked=planNotice(n,current);
  if (checked.route!=="whatsapp" || checked.sender.phoneId!==plan.sender.phoneId ||
      checked.sender.waba!==plan.sender.waba || checked.template.name!==plan.template.name) {
    await ledger.finish(n.tenant,plan.key,"released");
    return {route:checked.route==="reject"?"reject":fallback(current)};
  }
  const sent=await transport.send(n,checked).catch(()=>({outcome:"unknown" as const}));
  if (sent.outcome==="accepted" && sent.messageId)
    return {route:"pending",messageId:sent.messageId,key:plan.key};
  const failed=sent.outcome==="rejected";
  await ledger.finish(n.tenant,plan.key,failed?"released":"uncertain");
  return {route:failed?fallback(current):"reconcile"};
}

export type Delivery = {tenant:string;waba:string;phoneId:string;messageId:string};
export type Receipt = Delivery & {status:"sent"|"delivered"|"read"|"failed"};
export type Attempt = Delivery & {key:string;state:"pending"|"uncertain"|"settled"|"released"};

// Invoke only after signature verification, trusted sender lookup and inbox deduplication.
export function reconcile(a:Attempt,r:Receipt) {
  if (!a.messageId || a.messageId!==r.messageId || a.tenant!==r.tenant ||
      a.waba!==r.waba || a.phoneId!==r.phoneId) return "reject";
  if (r.status==="sent") return "ignore";
  const next=r.status==="delivered" || r.status==="read" ? "settled" :
    r.status==="failed" ? "released" : null;
  if (!next) return "reject";
  if (a.state===next) return "ignore";
  if (a.state==="settled" || a.state==="released") return "review";
  return next;
}

// Caller persists the result under an attempt lock. The ledger also guards terminal states.
export async function applyReceipt(attempt:Attempt,receipt:Receipt,ledger:Ledger) {
  const decision=reconcile(attempt,receipt);
  if (decision==="released" || decision==="settled")
    await ledger.finish(attempt.tenant,attempt.key,decision);
  return decision;
}
