"use client";

import { useEffect, useState } from "react";

type ConfirmMeta = {
  reviewUrl: string | null;
  googleCalendarUrl: string | null;
  icsUrl: string | null;
};

export default function BookingConfirmed({
  bookingId,
  cancelToken,
  paidAmount, wa,
}: {
  bookingId: string;
  cancelToken?: string | null;
  wa?: boolean;
  paidAmount?: string;
}) {
  const [waNote,setWaNote]=useState("");
  async function consent(granted:boolean){
    const res=await fetch("/api/whatsapp/consent",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:bookingId,token:cancelToken,granted})}).catch(()=>null);
    setWaNote(res?.ok?(granted?"Acord salvat.":"Acord retras."):"Preferința nu a fost salvată.");
  }
  const [meta, setMeta] = useState<ConfirmMeta>({
    reviewUrl: null,
    googleCalendarUrl: null,
    icsUrl: null,
  });
  const [preference, setPreference] = useState("");

  async function prefer(action: "later" | "opt_out") {
    if (!cancelToken) return;
    const res = await fetch("/api/reviews/preference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: cancelToken, action }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setPreference(data.message || "Am salvat preferința.");
      setMeta((current) => ({ ...current, reviewUrl: null }));
    }
  }

  useEffect(() => {
    if (!cancelToken) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/bookings/confirm-meta?id=${encodeURIComponent(bookingId)}&t=${encodeURIComponent(cancelToken)}`,
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setMeta({
            reviewUrl: data.reviewUrl ?? null,
            googleCalendarUrl: data.googleCalendarUrl ?? null,
            icsUrl: data.icsUrl ?? null,
          });
        }
      } catch {
        // optional
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookingId, cancelToken]);

  const hasCalendar = Boolean(meta.googleCalendarUrl || meta.icsUrl);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
      <h1 className="text-2xl font-semibold text-frz-success">
        ✔ Programare confirmată
      </h1>

      {wa && <section className="my-4 max-w-md rounded-xl border p-4">
        <p>Opțional, Demo Barber Salon îți poate trimite prin WhatsApp confirmarea, reminderul, anularea și reprogramarea acestei rezervări. Poți retrage acordul aici.</p>
        <button type="button" onClick={()=>consent(true)}>Accept notificările WhatsApp</button> · <button type="button" onClick={()=>consent(false)}>Retrag acordul</button>
        <p role="status">{waNote}</p>
      </section>}
      {paidAmount ? (
        <p className="mt-2 text-frz-muted">Plata de test de {paidAmount} a fost confirmată.</p>
      ) : (
        <>
          <p className="mt-2 text-frz-muted">Vei primi un email de confirmare în câteva momente.</p>
          <p className="text-sm text-frz-muted">Verifică inbox / spam.</p>
        </>
      )}

      {hasCalendar && (
        <div className="mt-8 flex flex-col sm:flex-row gap-3 items-center">
          {meta.googleCalendarUrl && (
            <a
              href={meta.googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#1a73e8] text-white px-5 py-3 rounded-xl text-sm font-medium"
            >
              Adaugă în Google Calendar
            </a>
          )}
          {meta.icsUrl && (
            <a
              href={meta.icsUrl}
              className="inline-block bg-frz-ink text-frz-ink-contrast px-5 py-3 rounded-xl text-sm font-medium"
            >
              Descarcă pentru Apple / Outlook
            </a>
          )}
        </div>
      )}

      {preference ? (
        <p className="mt-6 text-sm text-frz-ink">{preference}</p>
      ) : meta.reviewUrl ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <a
            href={meta.reviewUrl}
            className="inline-block border border-frz-line text-frz-ink px-5 py-3 rounded-xl text-sm font-medium"
          >
            După vizită: lasă o recenzie
          </a>
          <p className="max-w-sm text-xs text-frz-muted">
            Linkul este pregătit, însă evaluarea poate fi trimisă doar după încheierea programării.
          </p>
          <button
            type="button"
            onClick={() => prefer("later")}
            className="text-sm text-frz-muted underline"
          >
            Poate mai târziu
          </button>
          <button
            type="button"
            onClick={() => prefer("opt_out")}
            className="text-sm text-frz-muted underline"
          >
            Nu mai doresc să primesc solicitări de recenzii
          </button>
        </div>
      ) : null}
    </div>
  );
}
