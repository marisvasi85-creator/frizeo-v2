import { after, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/email";
import { clientConfirmationTemplate } from "@/lib/email/templates/client-confirmation";
import { ensureReviewToken } from "@/lib/reviews/reviewAccess";
import { reviewUrlForToken } from "@/lib/reviews/reviewLinks";
import { barberNewBookingTemplate } from "@/lib/email/templates/barber-new-booking";
import { checkBookingLimit } from "@/lib/billing/checkBookingLimit";
import { syncBookingToGoogleCalendar } from "@/lib/google/syncBookingEvent";
import { sendSms } from "@/lib/sms/sendSms";
import { getNotificationSettings } from "@/lib/notifications/getNotificationSettings";
import { extendedSmsAllowedForTenant } from "@/lib/billing/smsAllowedForTenant";
import {
  jsDayToScheduleDay,
  timesOverlap,
} from "@/lib/schedule/time";
import { resolveDaySchedule } from "@/lib/schedule/resolveDaySchedule";
import { requireActiveBarberForNewBooking } from "@/lib/barbers/requireActiveBarberForBooking";
import { bookingClientUrls } from "@/lib/bookings/bookingClientUrls";
import { ensureBookingClientTokens } from "@/lib/bookings/ensureBookingClientTokens";
import { buildClientCalendarLinks } from "@/lib/calendar/buildClientCalendarLinks";
import { fetchResolvedBarberLocation } from "@/lib/location/fetchResolvedBarberLocation";
import { confirmPendingHold } from "@/lib/bookings/confirmPendingHold";
import {
  confirmPendingHoldWithOutbox,
  isMissingBookingNotificationOutboxSchema,
} from "@/lib/bookings/confirmPendingHoldWithOutbox";
import { isBookingNotificationOutboxEnabled } from "@/lib/bookings/notificationOutboxConfig";
import { processBookingNotificationBatch } from "@/lib/bookings/notificationOutboxWorker";
import { normalizeClientNotes } from "@/lib/bookings/normalizeClientNotes";
import { reservePendingHold, type ReservedHold } from "@/lib/bookings/reservePendingHold";
import {
  requireManagedBarber,
} from "@/lib/barber-access/authorization";
import { assertBookingLeadTimeForBarber } from "@/lib/bookings/bookingLeadTime";
import {
  checkBarberBookingAccess,
  isMissingBarberAccessSchema,
  publicAccessMessage,
} from "@/lib/barber-access/server";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { getPaymentQuotes, type PaymentQuote } from "@/lib/payments/quotes";
import { beginBookingPayment, checkoutLocation, isPaymentUuid, paymentForRetry } from "@/lib/payments/bookingPayments";
import { refundPolicyVersion } from "@/lib/payments/display";

export async function POST(req: Request) {
  try {
    const supabase = supabaseAdmin;
    const body = await req.json();

    const {
      bookingId,
      barber_id,
      barber_service_id,
      date,
      start_time,
      client_name,
      client_phone,
      client_email,
      client_notes,
      booking_context,
    } = body;

    if (!client_name || !client_phone) {
      return NextResponse.json(
        { error: "Date incomplete" },
        { status: 400 }
      );
    }

    const isOneShot = Boolean(
      !bookingId && barber_id && barber_service_id && date && start_time,
    );

    if (!bookingId && !isOneShot) {
      return NextResponse.json(
        { error: "Date incomplete" },
        { status: 400 }
      );
    }

    let booking: ReservedHold | null = null;
    let isDashboardBooking = false;
    let dashboardActorId: string | null = null;
    let bypassMinNotice = false;
    let slotAlreadyReserved = false;
    let settings: Awaited<ReturnType<typeof getNotificationSettings>> | null =
      null;
    let smsAllowed = false;
    let paymentQuote: PaymentQuote | undefined;
    const requestId = isPaymentUuid(body.paymentRequestId) ? body.paymentRequestId : null;
    const acceptQuote = (quote: PaymentQuote) => quote.ready && quote.amount_minor != null && requestId &&
      body.paymentConsent?.refundPolicy === refundPolicyVersion && body.paymentConsent?.version === quote.version &&
      body.paymentConsent?.amountMinor === quote.amount_minor;

    if (isOneShot) {
      const limited = await enforceRateLimit(req, {
        bucket: "booking-hold",
        limit: 30,
        windowSeconds: 600,
      });
      if (limited) return limited;

      const dashboardContext = booking_context === "dashboard"
        ? await requireManagedBarber(barber_id)
        : null;

      if (dashboardContext instanceof NextResponse) return dashboardContext;

      if (dashboardContext) {
        bypassMinNotice = true;
        isDashboardBooking = true;
        dashboardActorId = dashboardContext.auth.user.id;
      }

      if (!isDashboardBooking && isIsolatedStaging()) {
        if (requestId && [barber_id, barber_service_id].every(isPaymentUuid) &&
          typeof date === "string" && typeof start_time === "string" && typeof client_phone === "string") {
          const previous = await paymentForRetry({
            requestId, barberId: barber_id, serviceId: barber_service_id, date, start: start_time, phone: client_phone,
          });
          if (previous) return NextResponse.json({ requiresPayment: true, ...await checkoutLocation(previous) }, { status: 202 });
        }
        paymentQuote = (await getPaymentQuotes(barber_id)).find((quote) => quote.service_id === barber_service_id);
        if (paymentQuote && !acceptQuote(paymentQuote)) {
          return NextResponse.json({
            error: paymentQuote.ready ? "Verifică avansul și acceptă condițiile de plată." : "Plata online pentru acest serviciu nu este momentan disponibilă.",
          }, { status: paymentQuote.ready ? 409 : 503 });
        }
      }

      const reserved = await reservePendingHold({
        barberId: barber_id,
        barberServiceId: barber_service_id,
        date,
        startTime: start_time,
        clientPhone: client_phone,
        isDashboardBooking,
        bypassMinNotice,
        bypassGoogleBusy: isDashboardBooking,
      });

      if (!reserved.ok) {
        return NextResponse.json(
          reserved.accessStatus
            ? { error: reserved.error, accessStatus: reserved.accessStatus }
            : { error: reserved.error },
          { status: reserved.status },
        );
      }

      booking = reserved.hold;
      slotAlreadyReserved = true;
    }

    // =========================
    // 🔥 LUĂM BOOKING ÎNAINTE
    // =========================
    if (!slotAlreadyReserved) {
    const { data: fetchedBooking, error: fetchError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .single();

    booking = fetchedBooking;

    if (fetchError || !booking) {
      return NextResponse.json(
        { error: "Slot indisponibil sau expirat" },
        { status: 400 }
      );
    }

    const barberCheck = await requireActiveBarberForNewBooking(
      booking.barber_id
    );

    if (!barberCheck.ok) {
      return NextResponse.json(
        { error: barberCheck.error },
        { status: barberCheck.status }
      );
    }

    const dashboardContext = booking_context === "dashboard"
      ? await requireManagedBarber(booking.barber_id)
      : null;

    if (dashboardContext instanceof NextResponse) return dashboardContext;

    if (dashboardContext) {
      bypassMinNotice = true;
      isDashboardBooking = true;
      dashboardActorId = dashboardContext.auth.user.id;
    }

    if (!isDashboardBooking) {
      const bookingAccess = await checkBarberBookingAccess({
        barberId: booking.barber_id,
        phone: client_phone,
      });

      if (!bookingAccess.canBook) {
        return NextResponse.json(
          {
            error: publicAccessMessage(bookingAccess),
            accessStatus: bookingAccess.status,
          },
          { status: 403 },
        );
      }
    }

    const leadTime = await assertBookingLeadTimeForBarber(
      supabase,
      booking.barber_id,
      booking.date,
      booking.start_time,
      { bypassMinNotice },
    );

    if (!leadTime.ok) {
      return NextResponse.json({ error: leadTime.error }, { status: 400 });
    }
    
    // =========================
// 🔥 PLAN LIMIT
// =========================

const [limit, fetchedSettings, fetchedSmsAllowed] = await Promise.all([
  checkBookingLimit(booking.tenant_id),
  getNotificationSettings(booking.tenant_id),
  extendedSmsAllowedForTenant(booking.tenant_id),
]);
settings = fetchedSettings;
smsAllowed = fetchedSmsAllowed;

if (!limit.allowed) {
  return NextResponse.json(
    {
      error:
        "Ai atins limita planului Free. Upgrade necesar.",
    },
    { status: 403 }
  );
}
    // =========================
    // 🔥 VALIDARE PAUZĂ (CORECT)
    // =========================
    const day = jsDayToScheduleDay(booking.date);

    const [{ data: schedule }, { data: override }, { data: barberRow }] =
      await Promise.all([
        supabase
          .from("barber_weekly_schedule")
          .select("*")
          .eq("barber_id", booking.barber_id)
          .eq("day_of_week", day)
          .maybeSingle(),
        supabase
          .from("barber_day_overrides")
          .select("*")
          .eq("barber_id", booking.barber_id)
          .eq("date", booking.date)
          .maybeSingle(),
        supabase
          .from("barbers")
          .select("schedule_mode")
          .eq("id", booking.barber_id)
          .maybeSingle(),
      ]);

    const scheduleMode =
      barberRow?.schedule_mode === "selective" ? "selective" : "weekly";
    const resolved = resolveDaySchedule(schedule, override, scheduleMode);

    if (!resolved.isWorking) {
      return NextResponse.json(
        { error: "Ziua selectată nu este disponibilă" },
        { status: 400 }
      );
    }

    if (
      resolved.breakEnabled &&
      resolved.breakStart &&
      resolved.breakEnd
    ) {
      const overlap = timesOverlap(
        booking.start_time,
        booking.end_time,
        resolved.breakStart,
        resolved.breakEnd
      );

      if (overlap) {
        return NextResponse.json(
          { error: "Nu poți programa peste pauză" },
          { status: 400 }
        );
      }
    }
    }

    if (!booking) {
      return NextResponse.json(
        { error: "Slot indisponibil sau expirat" },
        { status: 400 }
      );
    }

    const confirmId = String(bookingId || booking.id);
    const notes = normalizeClientNotes(client_notes);
    if (!isDashboardBooking && isIsolatedStaging()) {
      paymentQuote ??= (await getPaymentQuotes(booking.barber_id)).find((quote) => quote.service_id === booking.barber_service_id);
      if (paymentQuote || booking.frizeo5_payment_required) {
        if (!paymentQuote || !acceptQuote(paymentQuote) || typeof client_name !== "string" || typeof client_phone !== "string") {
          return NextResponse.json({ error: "Pentru acest serviciu, confirmarea se face după plata online." }, { status: 409 });
        }
        const payment = await beginBookingPayment({
          bookingId: confirmId, requestId, version: paymentQuote.version, amount: paymentQuote.amount_minor!,
          clientName: client_name.trim().slice(0, 150), phone: client_phone.trim().slice(0, 32),
          email: typeof client_email === "string" ? client_email.trim().slice(0, 254) : null, notes,
        }).catch(async () => {
          if (slotAlreadyReserved) await supabase.from("bookings").update({ status: "cancelled" })
            .eq("id", confirmId).eq("status", "pending").eq("frizeo5_payment_required", false);
          return null;
        });
        if (!payment) return NextResponse.json({ error: "Intervalul sau tariful s-a schimbat. Verifică disponibilitatea." }, { status: 409 });
        try {
          return NextResponse.json({ requiresPayment: true, ...await checkoutLocation(payment) }, { status: 202 });
        } catch {
          return NextResponse.json({ error: "Plata nu a putut fi deschisă. Încearcă din nou cât timp intervalul este rezervat." }, { status: 503 });
        }
      }
    }
    const useNotificationOutbox =
      !isDashboardBooking && isBookingNotificationOutboxEnabled();
    let notificationOutboxActive = useNotificationOutbox;

    // =========================
    // 🔥 CONFIRMĂ DOAR DUPĂ VALIDARE (atomic: un singur winner trimite notificări)
    // =========================
    let data: ReservedHold | null = null;
    let error: { code?: string | null; message?: string | null } | null = null;
    let didConfirm = false;

    if (isDashboardBooking) {
      const manualResult = await supabase.rpc("confirm_manual_booking_access", {
        p_booking_id: confirmId,
        p_client_name: client_name,
        p_client_phone: client_phone,
        p_client_email: client_email || null,
        p_client_notes: notes,
        p_actor: dashboardActorId,
      });

      data = Array.isArray(manualResult.data)
        ? manualResult.data[0]
        : manualResult.data;
      error = manualResult.error;

      // Safe deployment order: before the additive migration reaches the
      // shared database, dashboard bookings keep their legacy open behavior.
      if (error && isMissingBarberAccessSchema(error)) {
        const fallback = await confirmPendingHold(supabase, {
          bookingId: confirmId,
          client_name,
          client_phone,
          client_email,
          client_notes: notes,
        });
        if (fallback.ok) {
          data = fallback.booking as typeof booking;
          error = null;
          didConfirm = fallback.didConfirm;
        } else {
          data = null;
          error = fallback.error as typeof error;
        }
      } else if (data) {
        didConfirm = true;
      } else {
        const { data: existing } = await supabase
          .from("bookings")
          .select("*")
          .eq("id", confirmId)
          .eq("status", "confirmed")
          .maybeSingle();
        if (existing) {
          data = existing;
          error = null;
          didConfirm = false;
        }
      }
    } else {
      let publicResult = useNotificationOutbox
        ? await confirmPendingHoldWithOutbox<typeof booking>({
            bookingId: confirmId,
            clientName: client_name,
            clientPhone: client_phone,
            clientEmail: client_email,
            clientNotes: notes,
          })
        : await confirmPendingHold(supabase, {
            bookingId: confirmId,
            client_name,
            client_phone,
            client_email,
            client_notes: notes,
          });

      // Additive deployment safety: code can reach staging before the SQL
      // migration. Keep booking functional through the legacy path.
      if (
        !publicResult.ok &&
        useNotificationOutbox &&
        isMissingBookingNotificationOutboxSchema(publicResult.error)
      ) {
        notificationOutboxActive = false;
        publicResult = await confirmPendingHold(supabase, {
          bookingId: confirmId,
          client_name,
          client_phone,
          client_email,
          client_notes: notes,
        });
      }

      if (publicResult.ok) {
        data = publicResult.booking as typeof booking;
        didConfirm = publicResult.didConfirm;
        error = null;
      } else {
        data = null;
        error = publicResult.error as typeof error;
      }
    }

    if (error && !isDashboardBooking) {
      const latestAccess = await checkBarberBookingAccess({
        barberId: booking.barber_id,
        phone: client_phone,
      });
      if (!latestAccess.canBook) {
        return NextResponse.json(
          {
            error: publicAccessMessage(latestAccess),
            accessStatus: latestAccess.status,
          },
          { status: 403 },
        );
      }
    }

    if (error || !data) {
      return NextResponse.json(
        { error: "Eroare confirmare booking" },
        { status: 400 }
      );
    }

    const replayTokens =
      data.cancel_token && data.reschedule_token
        ? {
            cancel_token: String(data.cancel_token),
            reschedule_token: String(data.reschedule_token),
          }
        : await ensureBookingClientTokens(data.id);

    // A concurrent retry already confirmed this hold — return success
    // without sending a second email, SMS, or Google Calendar event.
    if (!didConfirm) {
      return NextResponse.json({
        success: true,
        bookingId: data.id,
        cancelToken: replayTokens?.cancel_token ?? data.cancel_token ?? null,
      });
    }

    if (!isDashboardBooking && body.whatsappConsent===true && client_name==="Frizeo QA") {
      try {
        const {origin,demoTenant}=await import("@/lib/whatsapp/meta");
        const {acceptsPilotRequest}=await import("@/lib/whatsapp/pilotOrigin");
        if(acceptsPilotRequest(req,origin) && data.tenant_id===demoTenant && process.env.WHATSAPP_TEST_PHONE_ID){
          const {recipient,processTestBooking}=await import("@/lib/whatsapp/worker");
          const {error:consentError}=await supabase.from("wa_pilot_consent").insert({
            tenant_id:demoTenant,booking_id:data.id,recipient_hash:recipient(client_phone).hash,
            phone_id:process.env.WHATSAPP_TEST_PHONE_ID,granted:true,version:"booking-ro-1"
          });
          if(!consentError && !notificationOutboxActive && !client_email && settings?.booking_sms_enabled===false){
            const confirmedId=data.id;
            after(async()=>{await processTestBooking(demoTenant,confirmedId,"confirmation").catch(()=>false)});
          }
        }
      } catch {console.warn("wa_consent_unavailable")}
    }
    if (notificationOutboxActive) {
      // The durable rows already exist in the same DB transaction as the
      // confirmation. `after` provides low-latency delivery; the cron worker
      // remains the retry/failure-recovery path.
      after(async () => {
        try {
          await processBookingNotificationBatch({
            bookingId: data.id,
            limit: 4,
          });
        } catch (error) {
          console.error("BOOKING NOTIFICATION AFTER ERROR:", error);
        }
      });

      return NextResponse.json({
        success: true,
        bookingId: data.id,
        cancelToken: replayTokens?.cancel_token ?? data.cancel_token ?? null,
      });
    }

    // =========================
    // 🔥 SERVICE
    // =========================
    if (!settings) {
      const [fetchedSettings, fetchedSmsAllowed] = await Promise.all([
        getNotificationSettings(String(data.tenant_id)),
        extendedSmsAllowedForTenant(String(data.tenant_id)),
      ]);
      settings = fetchedSettings;
      smsAllowed = fetchedSmsAllowed;
    }

    const { data: service } = await supabase
      .from("barber_services")
      .select("display_name, name")
      .eq("id", data.barber_service_id)
      .single();

    const serviceName =
      service?.display_name || service?.name || "Serviciu";

    // =========================
    // 🔥 BARBER
    // =========================
    let barberEmail: string | null = null;
    let barberName = "Barber";

    try {
      const { data: barber } = await supabase
        .from("barbers")
        .select("user_id, display_name")
        .eq("id", data.barber_id)
        .single();

      barberName = barber?.display_name || "Barber";

      if (barber?.user_id) {
        const { data: userData } =
          await supabase.auth.admin.getUserById(barber.user_id);

        barberEmail = userData?.user?.email || null;
      }
    } catch (e) {
      console.error("BARBER ERROR:", e);
    }

    const bookingLocation = await fetchResolvedBarberLocation(
      data.barber_id,
      data.tenant_id,
    );

    // =========================
    // 🔥 FORMAT
    // =========================
    const formattedDate = new Date(data.date).toLocaleDateString("ro-RO");
    const formattedTime = data.start_time?.slice(0, 5);

    const tokens = replayTokens;
    const bookingForUrls = {
      ...data,
      cancel_token: tokens?.cancel_token ?? data.cancel_token,
      reschedule_token: tokens?.reschedule_token ?? data.reschedule_token,
    };
    const { cancelUrl, rescheduleUrl } = bookingClientUrls(bookingForUrls);

    const calendarLinks =
      tokens?.cancel_token && data.end_time
        ? buildClientCalendarLinks({
            bookingId: data.id,
            serviceName,
            barberName,
            date: data.date,
            startTime: data.start_time,
            endTime: data.end_time,
            cancelToken: tokens.cancel_token,
            locationAddress: bookingLocation?.formattedAddress,
            notes,
            cancelUrl,
            rescheduleUrl,
          })
        : null;

// =========================
// 📅 GOOGLE CALENDAR
// =========================

try {
  await syncBookingToGoogleCalendar(supabase, data, {
    clientName: client_name,
    clientPhone: client_phone,
    serviceName,
    notes,
  });
} catch (e) {
  console.error("GOOGLE CALENDAR ERROR:", e);
}

    // =========================
    // 📩 EMAIL CLIENT
    // =========================
    if (
  client_email &&
  settings?.booking_email_enabled
) {
      try {
        const reviewToken = await ensureReviewToken(data.id);
        await sendEmail({
          to: client_email,
          subject: "Programare confirmată",
          html: clientConfirmationTemplate({
            clientName: client_name,
            barberName,
            serviceName,
            date: formattedDate,
            time: formattedTime,
            cancelUrl,
            rescheduleUrl,
            location: bookingLocation,
            notes,
            googleCalendarUrl: calendarLinks?.googleUrl,
            icsUrl: calendarLinks?.icsUrl,
            feedbackUrl: reviewToken ? reviewUrlForToken(reviewToken) : null,
          }),
          icsContent: calendarLinks?.icsContent,
        });
      } catch (e) {
        console.error("CLIENT EMAIL ERROR:", e);
      }
    }

    // =========================
// 📱 SMS CLIENT
// =========================

if (
  client_phone &&
  settings?.booking_sms_enabled &&
  smsAllowed
) {

try {

  await sendSms({
    phone: client_phone,

    message:
`Frizeo

Programarea ta este confirmata.

${formattedDate}
${formattedTime}

${serviceName}${bookingLocation?.formattedAddress ? `\n\n${bookingLocation.formattedAddress}` : ""}`,
    meta: {
      tenantId: data.tenant_id,
      bookingId: data.id,
      barberId: data.barber_id,
      smsType: "booking",
    },
  });

} catch (e) {

  console.error(
    "SMS CLIENT ERROR:",
    e
  );

}
}
    // =========================
    // 📩 EMAIL BARBER
    // =========================
    if (
  barberEmail &&
  settings?.booking_email_enabled
) {
      try {
        await sendEmail({
          to: barberEmail,
          subject: "Programare nouă",
          html: barberNewBookingTemplate({
            clientName: client_name,
            phone: client_phone,
            serviceName,
            date: formattedDate,
            time: formattedTime,
            notes,
          }),
        });
      } catch (e) {
        console.error("BARBER EMAIL ERROR:", e);
      }
    }

    return NextResponse.json({
      success: true,
      bookingId: data.id,
      cancelToken: tokens?.cancel_token ?? data.cancel_token ?? null,
    });

  } catch (err) {
    console.error("CREATE ERROR:", err);

    return NextResponse.json(
      { error: "Eroare server" },
      { status: 500 }
    );
  }
}
