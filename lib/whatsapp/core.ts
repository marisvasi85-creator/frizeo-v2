import {createHmac,timingSafeEqual} from "node:crypto";

export const kinds = ["confirmation","reminder","cancelled","rescheduled"] as const;
export type Kind = typeof kinds[number];
export function signature(raw: Buffer, header: string | null, secret: string) {
  if(!secret || !header || !/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  return timingSafeEqual(createHmac("sha256",secret).update(raw).digest(),Buffer.from(header.slice(7),"hex"));
}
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
  controls:{enabled:boolean; consent:boolean; list:string; reserve:()=>Promise<string>; uncertain:()=>Promise<void>}) {
  if(!controls.enabled || !controls.consent || !allowed(input.phone,controls.list)) return null;
  template(input.kind);
  if(await controls.reserve()!=="reserved") return null;
  try {return await provider.send(input)}
  catch {await controls.uncertain(); throw Error("delivery_unknown")}
}
