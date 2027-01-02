import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { allowBarberScheduling } from "@/lib/barbers/requireActiveBarberForBooking";
import {
  barberBelongsToTenant,
  getCurrentBarberId,
  isAuthError,
  requireTenantAccess,
} from "@/lib/auth/requireTenantAccess";
import { getActiveBookings } from "@/lib/schedule/bookings";
import { resolveDaySchedule } from "@/lib/schedule/resolveDaySchedule";
import {
  jsDayToScheduleDay,
  minutesToTime,
  timeToMinutes,
} from "@/lib/schedule/time";
import {
  getBarberMinNoticeHours,
  getSlotEligibility,
} from "@/lib/bookings/bookingLeadTime";
import {
  getGoogleBusyIntervalsForDate,
} from "@/lib/google/getGoogleBusyIntervals";
import { generatePublicFreeSlots } from "@/lib/schedule/generatePublicFreeSlots";
import { isBookableCatalogService } from "@/lib/services/catalog";
import { onlineBookingAvailable } from "@/lib/marketplace/phase3";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    return await getSlots(req);
  } catch (err) {
    console.error("SLOTS ERROR:", err);
    return NextResponse.json(
      { slots: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}

async function getSlots(req: Request) {
  const { searchParams } = new URL(req.url);

  const barberId = searchParams.get("barberId");
  const date = searchParams.get("date");
  const serviceId = searchParams.get("serviceId");
  const mode = searchParams.get("mode");
  const excludeBookingId = searchParams.get("excludeBookingId");

  if (!barberId || !date) {
    return NextResponse.json({ slots: [] });
  }

  const bookingDate = date;

  if (mode === "admin") {
    const auth = await requireTenantAccess(["owner", "manager", "barber"]);
    if (isAuthError(auth)) return auth;

    const belongs = await barberBelongsToTenant(
      supabaseAdmin,
      barberId,
      auth.tenantId,
    );
    if (!belongs) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (auth.role === "barber") {
      const currentBarberId = await getCurrentBarberId(
        auth.user.id,
        auth.tenantId,
      );
      if (currentBarberId !== barberId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
  }

  const barberCheck = await allowBarberScheduling(barberId, {
    excludeBookingId,
  });

  if (mode !== "admin" && !(await onlineBookingAvailable(barberId))) {
    return NextResponse.json({ slots: [] });
  }

  if (!barberCheck.ok) {
    return NextResponse.json({ slots: [], error: barberCheck.error });
  }

  const supabase = supabaseAdmin;

  const day = jsDayToScheduleDay(bookingDate);

  const [{ data: override }, { data: schedule }, { data: barberRow }] =
    await Promise.all([
      supabase
        .from("barber_day_overrides")
        .select("*")
        .eq("barber_id", barberId)
        .eq("date", bookingDate)
        .maybeSingle(),
      supabase
        .from("barber_weekly_schedule")
        .select("*")
        .eq("barber_id", barberId)
        .eq("day_of_week", day)
        .maybeSingle(),
      supabase
        .from("barbers")
        .select("schedule_mode")
        .eq("id", barberId)
        .maybeSingle(),
    ]);

  let effectiveOverride = override;

  if (mode === "admin" && excludeBookingId && override?.is_closed) {
    const { data: excludedBooking } = await supabase
      .from("bookings")
      .select("date")
      .eq("id", excludeBookingId)
      .maybeSingle();

    if (excludedBooking?.date === date) {
      effectiveOverride = null;
    }
  }

  const scheduleMode =
    barberRow?.schedule_mode === "selective" ? "selective" : "weekly";
  const resolved = resolveDaySchedule(
    schedule,
    effectiveOverride,
    scheduleMode,
  );

  if (!resolved.isWorking || !resolved.workStart || !resolved.workEnd) {
    return NextResponse.json({ slots: [] });
  }

  const start = timeToMinutes(resolved.workStart);
  const end = timeToMinutes(resolved.workEnd);

  const breakStart =
    resolved.breakEnabled && resolved.breakStart
      ? timeToMinutes(resolved.breakStart)
      : null;

  const breakEnd =
    resolved.breakEnabled && resolved.breakEnd
      ? timeToMinutes(resolved.breakEnd)
      : null;

  let duration = resolved.slotDuration ?? 15;

  if (serviceId) {
    const { data: service } = await supabase
      .from("barber_services")
      .select("duration, active, deleted_at")
      .eq("id", serviceId)
      .maybeSingle();

    if (!service) {
      if (!excludeBookingId) {
        return NextResponse.json({ slots: [] });
      }
    } else if (!excludeBookingId && !isBookableCatalogService(service)) {
      return NextResponse.json({ slots: [] });
    } else {
      duration = service.duration;
    }
  }

  const { data: bookings } = await supabase
    .from("bookings")
    .select("*")
    .eq("barber_id", barberId)
    .eq("date", bookingDate)
    .in("status", ["confirmed", "pending"]);

  const activeBookings = getActiveBookings(bookings).filter(
    (b) => b.id !== excludeBookingId
  );

  const minNoticeHours = await getBarberMinNoticeHours(supabase, barberId);
  const bypassMinNotice = mode === "admin";
  const now = new Date();

  const googleBusyIntervals =
    mode !== "admin"
      ? await getGoogleBusyIntervalsForDate(supabase, barberId, bookingDate)
      : [];

  if (mode !== "admin") {
    const freeSlots = generatePublicFreeSlots({
      date: bookingDate,
      resolved,
      duration,
      bookings: activeBookings,
      googleBusyIntervals,
      minNoticeHours,
      now,
      excludeBookingId,
    });

    return NextResponse.json({
      slots: freeSlots.map((time) => ({ type: "free", time })),
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  function generateAdminSlots(startMin: number, endMin: number) {
    const arr: any[] = [];
    const step = duration;

    for (let t = startMin; t + duration <= endMin; t += step) {
      const slotStart = t;
      const slotEnd = t + duration;

      const booking = activeBookings.find((b) => {
        const bStart = timeToMinutes(b.start_time);
        const bEnd = timeToMinutes(b.end_time);
        return slotStart < bEnd && slotEnd > bStart;
      });

      if (booking) {
        const isStart = timeToMinutes(booking.start_time) === slotStart;

        if (isStart) {
          arr.push({
            type: "booking",
            time: booking.start_time.slice(0, 5),
            end: booking.end_time.slice(0, 5),
            booking,
          });
        }
        continue;
      }

      if (breakStart !== null && breakEnd !== null) {
        const overlapsBreak = slotStart < breakEnd && slotEnd > breakStart;
        if (overlapsBreak) continue;
      }

      const slotTime = minutesToTime(t);
      const eligibility = getSlotEligibility({
        date: bookingDate,
        startTime: slotTime,
        minNoticeHours,
        now,
        bypassMinNotice,
      });

      if (!eligibility.eligible) {
        if (eligibility.reason === "past") {
          arr.push({
            type: "unavailable",
            time: slotTime,
            reason: eligibility.reason,
          });
        }
        continue;
      }

      arr.push({
        type: "free",
        time: slotTime,
      });
    }

    return arr;
  }

  let finalSlots: any[] = [];

  if (breakStart === null || breakEnd === null) {
    finalSlots = generateAdminSlots(start, end);
  } else {
    finalSlots = [
      ...generateAdminSlots(start, breakStart),
      {
        type: "break",
        start: minutesToTime(breakStart),
        end: minutesToTime(breakEnd),
      },
      ...generateAdminSlots(breakEnd, end),
    ];
  }

  return NextResponse.json(
    { slots: finalSlots },
    { headers: { "Cache-Control": "no-store" } },
  );
}
