import { after, NextRequest, NextResponse } from "next/server";
import {
  bookingAccessibleByUser,
  getCurrentBarberId,
  isAuthError,
  requireTenantAccess,
} from "@/lib/auth/requireTenantAccess";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/email";
import { cancelBookingTemplate } from "@/lib/email/templates/cancel-booking";
import { releaseGoogleEventForBarber } from "@/lib/google/releaseCancelledBookingEvents";
import { sendSms } from "@/lib/sms/sendSms";
import { getNotificationSettings } from "@/lib/notifications/getNotificationSettings";
import { extendedSmsAllowedForTenant } from "@/lib/billing/smsAllowedForTenant";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { refundAfterCancellation } from "@/lib/payments/bookingPayments";
import { isStagingBackgroundJobsEnabled } from "@/lib/app/environment";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const { token, bookingId } = body;

    let booking = null;

    if (bookingId) {
      const auth = await requireTenantAccess(["owner", "manager", "barber"]);

      if (isAuthError(auth)) {
        return auth;
      }

      const barberId =
        auth.role === "barber"
          ? await getCurrentBarberId(auth.user.id, auth.tenantId)
          : null;

      const canAccess = await bookingAccessibleByUser(
        bookingId,
        auth.tenantId,
        auth.role,
        barberId
      );

      if (!canAccess) {
        return NextResponse.json({ error: "Neautorizat" }, { status: 403 });
      }

      const { data } = await supabaseAdmin
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .single();

      booking = data;
    }

    if (token) {
      const { data } = await supabaseAdmin
        .from("bookings")
        .select("*")
        .eq("cancel_token", token)
        .single();

      booking = data;
    }

    if (!booking) {
      return NextResponse.json(
        { error: "Programarea nu a fost găsită" },
        { status: 404 }
      );
    }

    if (booking.status === "cancelled") {
      return NextResponse.json(
        { error: "Programarea este deja anulată" },
        { status: 400 }
      );
    }

    const paidFlow = isIsolatedStaging() && booking.frizeo5_payment_required === true;
    if (paidFlow) {
      const { data, error } = await supabaseAdmin.from("bookings").update({ status: "cancelled" })
        .eq("id", booking.id).eq("tenant_id", booking.tenant_id).eq("status", booking.status).select("id").maybeSingle();
      if (error || !data) return NextResponse.json({ error: "Programarea s-a modificat. Reîncarcă pagina." }, { status: 409 });
      after(async () => {
        await refundAfterCancellation(booking.id, booking.tenant_id).catch(() => console.error("[booking-connect] cancellation reconciliation failed"));
      });
      if (booking.status === "pending" || !isStagingBackgroundJobsEnabled()) {
        return NextResponse.json({ success: true, ...(booking.status !== "pending" ? { refundRequested: true } : {}) });
      }
    }

    const settings = await getNotificationSettings(booking.tenant_id);
    const smsAllowed = await extendedSmsAllowedForTenant(booking.tenant_id);

    const googleReleased = await releaseGoogleEventForBarber({
      supabase: supabaseAdmin,
      barberId: booking.barber_id,
      googleEventId: booking.google_event_id,
    });

    const { error: cancelError } = await supabaseAdmin
      .from("bookings")
      .update({
        ...(booking.client_name==="Frizeo QA" && isIsolatedStaging()?{updated_at:new Date().toISOString()}:{}),
        ...(!paidFlow ? { status: "cancelled" } : {}),
        google_event_id: googleReleased ? null : booking.google_event_id,
      })
      .eq("id", booking.id);

    if (cancelError) {
      console.error("CANCEL BOOKING ERROR:", cancelError);
      return NextResponse.json(
        { error: "Nu s-a putut anula programarea" },
        { status: 500 }
      );
    }

    if(booking.client_name==="Frizeo QA"){
      after(async()=>{
        const {origin}=await import("@/lib/whatsapp/meta");
        if(!origin||new URL(req.url).origin!==origin)return;
        const {processTestBooking}=await import("@/lib/whatsapp/worker");
        await processTestBooking(booking.tenant_id,booking.id,"cancelled").catch(()=>false);
      });
    }
    if (
      booking.client_email &&
      settings?.cancel_email_enabled
    ) {
      await sendEmail({
        to: booking.client_email,
        subject: "Programare anulată",
        html: cancelBookingTemplate({
          clientName: booking.client_name,
          date: booking.date,
          time: `${booking.start_time} - ${booking.end_time}`,
        }),
      });
    }

    if (
      booking.client_phone &&
      settings?.cancel_sms_enabled &&
      smsAllowed
    ) {
      try {
        await sendSms({
          phone: booking.client_phone,
          message: `Frizeo

Programarea ta din
${booking.date}
${booking.start_time}

a fost anulata.`,
          meta: {
            tenantId: booking.tenant_id,
            bookingId: booking.id,
            barberId: booking.barber_id,
            smsType: "cancel",
          },
        });
      } catch (e) {
        console.error("CANCEL SMS ERROR:", e);
      }
    }

    return NextResponse.json({ success: true, ...(paidFlow ? { refundRequested: true } : {}) });
  } catch (err) {
    console.error(err);

    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
