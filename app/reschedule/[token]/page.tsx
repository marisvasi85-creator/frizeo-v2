import {pilotTenant} from "@/lib/whatsapp/onboarding";
import {origin} from "@/lib/whatsapp/meta";
import { supabaseAdmin } from "@/lib/supabase/admin";
import RescheduleClient from "./components/RescheduleClient";

type Props = {
  params: Promise<{
    token: string;
  }>;
};

export default async function Page({ params }: Props) {
  const { token } = await params;

  const { data: booking } = await supabaseAdmin
    .from("bookings")
    .select("*")
    .eq("reschedule_token", token)
    .single();

  if (!booking) {
    return <div>Link invalid sau expirat</div>;
  }

  return <RescheduleClient offerWhatsApp={booking.client_name==="Frizeo QA" && !booking.frizeo5_payment_required && pilotTenant(origin,booking.tenant_id,process.env)} booking={booking} token={token} />;
}
