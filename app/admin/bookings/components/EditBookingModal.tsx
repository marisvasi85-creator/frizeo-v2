"use client";

import { useEffect, useRef, useState } from "react";
import Calendar from "@/app/components/Calendar";
import AdminButton from "../../components/AdminButton";
import { AdminInput } from "../../components/AdminInput";
import { useSavedFeedback } from "../../components/useSavedFeedback";

type ApiSlot = {
  type: "free" | "booking" | "break" | "unavailable";
  time?: string;
  start?: string;
  end?: string;
  reason?: "past" | "notice";
  booking?: {
    id: string;
    client_name?: string;
  };
};

type Booking = {
  id: string;
  barber_id: string;
  barber_service_id: string;
  client_name: string;
  client_phone: string;
  client_email?: string;
  client_notes?: string | null;
  date: string;
  start_time: string;
  end_time: string;
  reschedule_token: string;
  barber?: { display_name?: string };
  barber_services?: {
    display_name?: string;
    name?: string;
    duration?: number;
  };
};

function normTime(t: string) {
  return t.slice(0, 5);
}

export default function EditBookingModal({
  booking,
  onClose,
  onSaved,
  onCancelled,
}: {
  booking: Booking;
  onClose: () => void;
  onSaved: () => void;
  onCancelled?: () => void;
}) {
  const originalDate = booking.date;
  const originalTime = normTime(booking.start_time);

  const [name, setName] = useState(booking.client_name);
  const [phone, setPhone] = useState(booking.client_phone || "");
  const [email, setEmail] = useState(booking.client_email || "");
  const [notes, setNotes] = useState(booking.client_notes || "");
  const [date, setDate] = useState(booking.date);
  const [slots, setSlots] = useState<ApiSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(originalTime);
  const [availableDays, setAvailableDays] = useState<string[]>([]);
  const [weeklySchedule, setWeeklySchedule] = useState<any[]>([]);
  const [overrides, setOverrides] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState("");
  const { saved: saveSuccess, markSaved: markSaveSuccess, clearSaved: clearSaveSuccess } =
    useSavedFeedback();
  const {
    saved: cancelSuccess,
    markSaved: markCancelSuccess,
    clearSaved: clearCancelSuccess,
  } = useSavedFeedback();
  const slotsRef = useRef<HTMLDivElement>(null);

  const serviceName =
    booking.barber_services?.display_name ||
    booking.barber_services?.name ||
    "Serviciu";

  const barberName = booking.barber?.display_name || "Frizer";

  useEffect(() => {
    async function loadAvailability() {
      const today = new Date();
      const from = localDateISO(today);
      const future = new Date();
      future.setDate(future.getDate() + 60);
      const to = localDateISO(future);

      const res = await fetch(
        `/api/availability?barberId=${booking.barber_id}&from=${from}&to=${to}&excludeBookingId=${booking.id}`
      );
      const data = await res.json();

      const days: string[] = data.availableDays || [];
      if (!days.includes(originalDate)) {
        days.push(originalDate);
      }

      setAvailableDays(days);
      setWeeklySchedule(data.weeklySchedule || []);
      setOverrides(data.overrides || []);
    }

    loadAvailability();
  }, [booking.barber_id, originalDate]);

  useEffect(() => {
    if (!date) return;

    setSlotsLoading(true);

    fetch(
      `/api/slots?barberId=${booking.barber_id}&date=${date}&serviceId=${booking.barber_service_id}&mode=admin&excludeBookingId=${booking.id}`
    )
      .then((r) => r.json())
      .then((data) => {
        const loaded: ApiSlot[] = Array.isArray(data?.slots) ? data.slots : [];
        setSlots(loaded);

        if (date === originalDate) {
          setSelectedSlot(originalTime);
        } else {
          const firstFree = loaded.find((s) => s.type === "free");
          setSelectedSlot(firstFree?.time || null);
        }
      })
      .finally(() => setSlotsLoading(false));
  }, [
    date,
    booking.barber_id,
    booking.barber_service_id,
    booking.id,
    originalDate,
    originalTime,
  ]);

  const freeSlots = slots.filter((s) => s.type === "free");
  const isOriginalSlot =
    date === originalDate && selectedSlot === originalTime;
  const canSave =
    !!selectedSlot || (date === originalDate && !!originalTime);

  const displaySlots =
    slots.length > 0
      ? slots
      : date === originalDate
        ? [{ type: "free" as const, time: originalTime }]
        : [];

  async function handleSave() {
    const startTime =
      selectedSlot || (date === originalDate ? originalTime : null);

    if (!startTime) {
      setError("Alege un interval disponibil");
      return;
    }

    setLoading(true);
    setError("");
    clearSaveSuccess();

    const duration = booking.barber_services?.duration || 30;
    const endTime = addMinutes(startTime, duration);
    const unchanged =
      date === originalDate && startTime === originalTime;

    try {
      if (unchanged) {
        const res = await fetch("/api/bookings/update-full", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: booking.id,
            client_name: name,
            client_phone: phone,
            client_email: email || null,
            client_notes: notes.trim() || null,
            barber_service_id: booking.barber_service_id,
            date,
            start_time: startTime,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Eroare la salvare");
          setLoading(false);
          return;
        }
      } else {
        const res = await fetch("/api/bookings/reschedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: booking.reschedule_token,
            new_date: date,
            new_start_time: startTime,
            new_end_time: endTime,
            client_name: name,
            client_phone: phone,
            client_email: email,
            client_notes: notes.trim() || null,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Eroare la reprogramare");
          setLoading(false);
          return;
        }
      }

      markSaveSuccess();
      setLoading(false);
      window.setTimeout(() => {
        onSaved();
        onClose();
      }, 700);
    } catch {
      setError("Eroare server. Încearcă din nou.");
      setLoading(false);
    }
  }

  async function handleCancelBooking() {
    const ok = confirm(
      `Anulezi programarea lui ${booking.client_name} din ${originalDate} la ${originalTime}?`
    );

    if (!ok) return;

    setCancelling(true);
    setError("");
    clearCancelSuccess();

    const res = await fetch("/api/bookings/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "Nu s-a putut anula programarea");
      setCancelling(false);
      return;
    }

    markCancelSuccess();
    setCancelling(false);
    window.setTimeout(() => {
      onCancelled?.();
      onClose();
    }, 700);
  }

  return (
    <div className="fixed inset-0 bg-frz-ink/40 flex items-center justify-center z-[100] p-4 pb-24 md:pb-4">
      <div className="bg-frz-card border border-frz-line p-4 sm:p-6 rounded-xl w-full max-w-md min-w-0 space-y-4 max-h-[min(90vh,calc(100dvh-7rem))] md:max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <div>
          <h2 className="text-lg font-semibold">Editează programarea</h2>
          <p className="text-sm text-emerald-400 mt-1">
            {barberName} · {serviceName}
            {booking.barber_services?.duration
              ? ` (${booking.barber_services.duration} min)`
              : ""}
          </p>
        </div>

        <div className="text-xs text-frz-ink/50">
          Curent: {originalDate} {originalTime} – {normTime(booking.end_time)}
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-2 rounded-lg text-sm">
            {error}
          </div>
        )}

        <AdminInput
          placeholder="Nume client"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <AdminInput
          placeholder="Telefon"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <AdminInput
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <textarea
          placeholder="Mențiuni (opțional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="w-full bg-frz-fog border border-frz-line rounded-lg px-4 py-3 text-frz-ink placeholder:text-frz-muted resize-y min-h-[80px]"
        />

        <div className="rounded-xl border border-frz-line bg-frz-fog p-2 sm:p-3 edit-booking-calendar min-w-0 overflow-x-hidden">
          <p className="text-xs text-frz-ink/50 mb-2 text-center">
            Zilele evidențiate au program activ
          </p>
          <Calendar
            value={date}
            onChange={setDate}
            weeklySchedule={weeklySchedule}
            overrides={overrides}
            availableDays={availableDays}
            allowDates={[originalDate]}
          />
        </div>

        <div ref={slotsRef}>
          <p className="text-sm text-frz-ink/70 mb-2">
            Intervale – {date}
            {slotsLoading && (
              <span className="text-frz-ink/40"> · se încarcă...</span>
            )}
          </p>

          {isOriginalSlot && freeSlots.length === 0 && !slotsLoading && (
            <p className="text-xs text-amber-600 mb-2">
              Programare la ora curentă ({originalTime}). Poți salva datele
              clientului sau alege altă oră/zi.
            </p>
          )}

          {!slotsLoading && displaySlots.length === 0 ? (
            <p className="text-sm text-frz-ink/50">
              Nu există intervale libere în această zi.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {displaySlots.map((s, index) => {
                if (s.type === "break") return null;

                const time = s.time || "";
                const isFree = s.type === "free";
                const isUnavailable = s.type === "unavailable";
                const isSelected = selectedSlot === time;
                const isCurrent =
                  date === originalDate && time === originalTime;

                return (
                  <button
                    key={`${s.type}-${time}-${index}`}
                    type="button"
                    disabled={!isFree}
                    onClick={() => isFree && setSelectedSlot(time)}
                    className={`py-2 rounded-lg text-sm transition ${
                      isUnavailable
                        ? "bg-frz-fog/80 border border-frz-line/40 text-frz-ink/30 cursor-not-allowed"
                        : !isFree
                        ? "bg-red-100 text-red-600 cursor-not-allowed"
                        : isSelected
                          ? "bg-frz-ink text-frz-ink-contrast"
                          : isCurrent
                            ? "bg-emerald-50 border border-emerald-300 text-frz-ink"
                            : "bg-frz-fog border border-frz-line text-frz-ink hover:border-frz-ink/30"
                    }`}
                  >
                    <div className="font-semibold">{time}</div>
                    {isUnavailable && (
                      <div className="text-xs opacity-80 truncate px-1">
                        {s.reason === "past" ? "Trecut" : "Indisponibil"}
                      </div>
                    )}
                    {!isFree && !isUnavailable && s.booking && (
                      <div className="text-xs opacity-80 truncate px-1">
                        {s.booking.client_name}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <AdminButton
            variant="secondary"
            fullWidth
            onClick={onClose}
            disabled={loading || cancelling}
            className="py-3"
          >
            Închide
          </AdminButton>

          <AdminButton
            fullWidth
            onClick={handleSave}
            disabled={!canSave || loading || cancelling || saveSuccess}
            loading={loading}
            loadingLabel="Se salvează..."
            saved={saveSuccess}
            savedLabel="Salvat ✔"
            className="py-3"
          >
            Salvează
          </AdminButton>
        </div>

        <AdminButton
          variant="danger"
          fullWidth
          onClick={handleCancelBooking}
          disabled={loading || cancelling || cancelSuccess}
          loading={cancelling}
          loadingLabel="Se anulează..."
          saved={cancelSuccess}
          savedLabel="Anulat ✔"
          className="py-3"
        >
          Anulează programarea
        </AdminButton>
      </div>

      <style jsx global>{`
        .edit-booking-calendar .rdp-root,
        .edit-booking-calendar .rdp {
          --rdp-accent-color: #0b0b0c;
          --rdp-background-color: #e8eef5;
          color: #0b0b0c;
          margin: 0 auto;
          width: 100%;
          max-width: 100%;
        }
        .edit-booking-calendar .rdp-month_grid,
        .edit-booking-calendar .rdp-table {
          width: 100%;
          table-layout: fixed;
        }
        .edit-booking-calendar .rdp-day,
        .edit-booking-calendar .rdp-weekday,
        .edit-booking-calendar .rdp-day_button {
          width: auto;
          max-width: 100%;
        }
        @media (max-width: 420px) {
          .edit-booking-calendar .rdp-root {
            --rdp-day-width: 100%;
            --rdp-day-height: 2.25rem;
            --rdp-day_button-width: 100%;
            --rdp-day_button-height: 2.1rem;
          }
        }
        .edit-booking-calendar .rdp-day_disabled {
          opacity: 0.25;
        }
        .edit-booking-calendar .rdp-caption_label,
        .edit-booking-calendar .rdp-weekday {
          color: rgba(11, 11, 12, 0.7);
        }
        .edit-booking-calendar .rdp-button:hover:not([disabled]),
        .edit-booking-calendar .rdp-day_button:hover:not([disabled]) {
          background-color: rgba(11, 11, 12, 0.06);
        }
      `}</style>
    </div>
  );
}

function localDateISO(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h);
  d.setMinutes(m + minutes);
  return d.toTimeString().slice(0, 5);
}
