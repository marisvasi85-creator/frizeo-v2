"use client";

import { useState } from "react";

export default function RequestAuthorReview({ salon, barber }: { salon: string; barber?: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      const email = new FormData(event.currentTarget).get("email");
      setPending(true);
      setMessage("");
      try {
        const response = await fetch("/api/reviews/author", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, salon, barber }),
        });
        const result = await response.json();
        setMessage(result.message || result.error || "Nu am putut trimite solicitarea.");
      } catch {
        setMessage("Verifică conexiunea și încearcă din nou.");
      } finally {
        setPending(false);
      }
    }}>
      <label className="block text-sm">Adresa de email
        <input type="email" name="email" autoComplete="email" required maxLength={200}
          className="mt-1 block w-full rounded-lg border border-frz-line bg-frz-bg p-2" />
      </label>
      <button disabled={pending} className="rounded-lg bg-frz-ink px-4 py-2 text-frz-ink-contrast disabled:opacity-60">
        {pending ? "Se trimite…" : "Trimite linkul de confirmare"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
