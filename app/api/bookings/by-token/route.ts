import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { paymentForBooking } from "@/lib/payments/bookingPayments";

export async function POST(req: Request) {
  const limited = await enforceRateLimit(req, {
    bucket: "booking-by-token",
    limit: 30,
    windowSeconds: 10 * 60,
  });
  if (limited) return limited;

  const supabase = supabaseAdmin;
  const { token } = await req.json();

  if (!token) {
    return NextResponse.json(
      { error: "Missing token" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("bookings")
    .select("id, client_name, date, start_time, status")
    .eq("cancel_token", token)
    .eq("status", "confirmed")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Link invalid" },
      { status: 404 }
    );
  }

  if (isIsolatedStaging()) {
    const payment = await paymentForBooking(data.id);
    if (payment) return NextResponse.json({
      ...data,
      refundableMinor: payment.disputed ? null : payment.amount_minor - payment.refunded_minor,
      paidMinor: payment.amount_minor,
    });
  }
  return NextResponse.json(data);
}
