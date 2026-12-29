"use client";

import { useState } from "react";

export default function ReviewInviteButton({ bookingId }: { bookingId: string }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: "email" | "link" | "whatsapp") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/reviews/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Nu am putut pregăti solicitarea.");
        return;
      }
      if (action === "link" && data.reviewUrl) {
        setLink(data.reviewUrl);
        try {
          await navigator.clipboard.writeText(data.reviewUrl);
          setMessage("Link copiat.");
        } catch {
          setMessage("Linkul este mai jos. Copiază-l manual.");
        }
        return;
      }
      if (action === "whatsapp" && data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
        setMessage(data.message);
        return;
      }
      setMessage(data.message || "Gata.");
    } catch {
      setError("Eroare de rețea.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-medium text-frz-ink">Solicită o recenzie</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run("email")}
          className="rounded-lg border border-frz-line px-2 py-1 text-xs"
        >
          Trimite prin email
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run("link")}
          className="rounded-lg border border-frz-line px-2 py-1 text-xs"
        >
          Copiază linkul
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run("whatsapp")}
          className="rounded-lg border border-frz-line px-2 py-1 text-xs"
        >
          WhatsApp
        </button>
      </div>
      {message ? <p className="text-xs text-emerald-700">{message}</p> : null}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      {link ? (
        <p className="text-xs break-all text-frz-muted">{link}</p>
      ) : null}
    </div>
  );
}
