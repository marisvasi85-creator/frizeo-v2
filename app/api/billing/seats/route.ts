import {getAdminSession} from "@/lib/auth/getAdminSession";
import {adjustSeats} from "@/lib/billing/seatBilling";
import {phase1Enabled} from "@/lib/billing/phase1";
import {isAllowedSeatBillingOrigin} from "@/lib/billing/seatOrigin";

export async function POST(request:Request) {
  const session=await getAdminSession();
  if (!phase1Enabled() || session?.role!=="owner" || !session.tenantId ||
      !isAllowedSeatBillingOrigin(request.headers.get("origin"), request.url))
    return Response.json({message:"Acces restricționat."},{status:403});
  const action=(await request.json().catch(()=>null))?.action;
  if (action!=="add" && action!=="reduce" && action!=="cancel") return Response.json({message:"Acțiune invalidă."},{status:400});
  try {return Response.json({message:await adjustSeats(session.tenantId,action)});}
  catch {return Response.json({message:"Verifică locurile ocupate, plățile și modificările deja programate."},{status:409});}
}
