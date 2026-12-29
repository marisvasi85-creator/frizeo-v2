import {origin,demoTenant} from "@/lib/whatsapp/meta";
import {pilotTenant} from "@/lib/whatsapp/onboarding";
import {processTestBooking} from "@/lib/whatsapp/worker";
import {supabaseAdmin as db} from "@/lib/supabase/admin";
import {kinds} from "@/lib/whatsapp/core";

export const maxDuration=60;
export async function POST(req:Request){
  const secret=process.env.CRON_SECRET;
  if(!secret || req.headers.get("authorization")!=="Bearer "+secret ||
     !origin || new URL(req.url).origin!==origin || process.env.WHATSAPP_SEND_ENABLED!=="true")
    return new Response(null,{status:404});
  const tenants=new Set([demoTenant,...(process.env.WHATSAPP_PILOT_TENANTS??"").split(",").map(x=>x.trim())]);
  let accepted=0,errors=0;
  for(const tenant of tenants){
    if(!pilotTenant(origin,tenant,process.env))continue;
    const {data,error}=await db.rpc("wa_pilot_due",{p_tenant:tenant});
    if(error){errors++;continue}
    for(const row of data??[]){
      if(!kinds.includes(row.kind))continue;
      try{
        if(await processTestBooking(tenant,row.booking,row.kind))accepted++;
      }catch{errors++}
    }
  }
  return Response.json({accepted,errors},{status:errors?503:200});
}
