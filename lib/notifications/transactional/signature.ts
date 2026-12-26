import {createHmac,timingSafeEqual} from "node:crypto";
export function signature(raw: Buffer, header: string | null, secret: string) {
  if(!secret || !header || !/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  return timingSafeEqual(createHmac("sha256",secret).update(raw).digest(),Buffer.from(header.slice(7),"hex"));
}
