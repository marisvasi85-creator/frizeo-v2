import { bookingActionButtonsHtml } from "@/lib/bookings/bookingClientUrls";
import { calendarEmailButtonsHtml } from "@/lib/calendar/bookingCalendar";
import { locationEmailHtml } from "@/lib/location/emailLocationHtml";
import type { ResolvedLocation } from "@/lib/location/types";

export function clientConfirmationTemplate({
  clientName,
  barberName,
  serviceName,
  date,
  time,
  cancelUrl,
  rescheduleUrl,
  location,
  notes,
  googleCalendarUrl,
  icsUrl,
  feedbackUrl,
}: {
  clientName: string;
  barberName: string;
  serviceName: string;
  date: string;
  time: string;
  cancelUrl: string;
  rescheduleUrl: string;
  location?: ResolvedLocation | null;
  notes?: string | null;
  googleCalendarUrl?: string | null;
  icsUrl?: string | null;
  feedbackUrl?: string | null;
}) {
  const calendarBlock =
    googleCalendarUrl && icsUrl
      ? calendarEmailButtonsHtml({
          googleUrl: googleCalendarUrl,
          icsUrl,
        })
      : "";

  return `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 20px;">
      <h2 style="color: #111;">Programare confirmată</h2>

      <p>Salut <strong>${clientName}</strong>,</p>

      <p>Programarea ta a fost confirmată cu succes.</p>

      <div style="background:#f5f5f5; padding:15px; border-radius:8px; margin:20px 0;">
        <p><strong>Frizer:</strong> ${barberName}</p>
        <p><strong>Serviciu:</strong> ${serviceName}</p>
        <p><strong>Data:</strong> ${date}</p>
        <p><strong>Ora:</strong> ${time}</p>
        ${notes ? `<p><strong>Mentiuni:</strong> ${notes}</p>` : ""}
      </div>

      ${locationEmailHtml(location)}

      ${calendarBlock}

      <p>Dacă ai nevoie să modifici sau să anulezi programarea:</p>

      ${bookingActionButtonsHtml(cancelUrl, rescheduleUrl)}

      ${feedbackUrl ? `<div style="margin:24px 0;padding:16px;border:1px solid #e5e7eb;border-radius:12px;"><p style="margin:0 0 10px;"><strong>După vizită, spune-ne cum a fost.</strong></p><p style="margin:0 0 12px;font-size:13px;color:#666;">Linkul este pregătit acum, dar evaluarea poate fi trimisă numai după încheierea programării.</p><a href="${feedbackUrl}" style="color:#111;text-decoration:underline;">Lasă o recenzie</a></div>` : ""}

      <p style="font-size:12px; color:#777;">
        Dacă nu ai făcut tu această programare, ignoră acest mesaj.
      </p>

      <hr style="margin:30px 0;" />

      <p style="font-size:12px; color:#aaa;">
        Frizeo • Sistem programări
      </p>
    </div>
  `;
}
