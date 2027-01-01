import { NextResponse } from "next/server";
import {
  bookingAccessibleByUser,
  getCurrentBarberId,
  isAuthError,
  requireTenantAccess,
  serviceBelongsToTenant,
} from "@/lib/auth/requireTenantAccess";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { addMinutesToTime, timesOverlap, timeToMinutes } from "@/lib/schedule/time";
import { getActiveBookings } from "@/lib/schedule/bookings";
import { normalizeClientNotes } from "@/lib/bookings/normalizeClientNotes";
import { assertBookingLeadTimeForBarber } from "@/lib/bookings/bookingLeadTime";
import { canUseServiceForExistingBooking } from "@/lib/services/catalog";

export async function POST(req: Request) {
  try {
    const auth = await requireTenantAccess(["owner", "manager", "barber"]);

    if (isAuthError(auth)) {
      return auth;
    }

    const body = await req.json();

    const {
      id,
      client_name,
      client_phone,
      client_email,
      client_notes,
      barber_service_id,
      date,
      start_time,
    } = body;

    if (!id || !date || !start_time) {
      return NextResponse.json({ error: "Date lipsă" }, { status: 400 });
    }

    const barberId =
      auth.role === "barber"
        ? await getCurrentBarberId(auth.user.id, auth.tenantId)
        : null;

    const canAccess = await bookingAccessibleByUser(
      id,
      auth.tenantId,
      auth.role,
      barberId
    );

    if (!canAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (barber_service_id) {
      const serviceOk = await serviceBelongsToTenant(
        barber_service_id,
        auth.tenantId
      );

      if (!serviceOk) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    const { data: service } = await supabaseAdmin
      .from("barber_services")
      .select("duration, active, deleted_at")
      .eq("id", barber_service_id)
      .maybeSingle();

    if (
      barber_service_id &&
      !canUseServiceForExistingBooking({
        service,
        requestedServiceId: barber_service_id,
        originalServiceId: booking?.barber_service_id,
      })
    ) {
      return NextResponse.json({ error: "Serviciu invalid" }, { status: 400 });
    }

    if (booking?.frizeo5_payment_required && barber_service_id && barber_service_id !== booking.barber_service_id) {
      return NextResponse.json({ error: "Serviciul poate fi schimbat prin anulare și o programare nouă." }, { status: 409 });
    }
    const duration = booking?.frizeo5_payment_required
      ? timeToMinutes(booking.end_time) - timeToMinutes(booking.start_time) : service?.duration || 30;
    const end_time = addMinutesToTime(start_time, duration);

    const { data: existing } = await supabaseAdmin
      .from("bookings")
      .select("id, start_time, end_time, status, expires_at")
      .eq("date", date)
      .eq("barber_id", booking?.barber_id)
      .neq("id", id)
      .in("status", ["confirmed", "pending"]);

    const overlap = getActiveBookings(existing).some((b) =>
      timesOverlap(start_time, end_time, b.start_time, b.end_time)
    );

    if (overlap) {
      return NextResponse.json({ error: "Slot ocupat" }, { status: 400 });
    }

    const leadTime = await assertBookingLeadTimeForBarber(
      supabaseAdmin,
      booking?.barber_id ?? "",
      date,
      start_time,
      { bypassMinNotice: true },
    );

    if (!leadTime.ok) {
      return NextResponse.json({ error: leadTime.error }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from("bookings")
      .update({
        client_name,
        client_phone,
        client_email: client_email ?? null,
        client_notes: normalizeClientNotes(client_notes),
        barber_service_id: booking?.frizeo5_payment_required ? booking.barber_service_id : barber_service_id,
        date,
        start_time,
        end_time,
      })
      .eq("id", id);

    if (error) {
      const message = error.message?.includes("Slot ocupat")
        ? "Slot ocupat"
        : "Update eșuat";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
