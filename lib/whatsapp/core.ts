import {dispatch as deliver,type Notice,type Policy} from "../notifications/transactional/engine";
export {signature} from "../notifications/transactional/signature";
export const kinds = ["confirmation","reminder","cancelled","rescheduled"] as const;
export type Kind = typeof kinds[number];
export function allowed(phone:string, list:string) {
  return /^\+[1-9]\d{7,14}$/.test(phone) && list.split(",").map(x=>x.trim()).includes(phone);
}
export function template(kind:Kind) {
  if(!kinds.includes(kind)) throw Error("invalid_kind");
  return "frizeo_booking_"+kind+"_v1";
}
export interface Provider {
  send(input:{phone:string;kind:Kind;params:string[];key:string}):Promise<string>
}
export async function dispatch(input:{phone:string;kind:Kind;params:string[];key:string}, provider:Provider,
  controls:{notice:Notice;load:()=>Promise<Policy>;list:string;reserve:()=>Promise<string>;
    finish:(state:"released"|"settled"|"uncertain")=>Promise<void>}) {
  if(!allowed(input.phone,controls.list)) return null;
  template(input.kind);
  const result=await deliver(controls.notice,controls.load,{
    reserve:controls.reserve,
    finish:(_tenant,_key,state)=>controls.finish(state)
  },{send:async()=>({outcome:"accepted",messageId:await provider.send(input)})});
  if(result.route==="reconcile") throw Error("delivery_unknown");
  return result.route==="pending"?result.messageId:null;
}
