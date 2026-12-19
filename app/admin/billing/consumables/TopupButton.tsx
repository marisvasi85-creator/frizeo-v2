"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function TopupButton({ sku, wallet, reconcile, disabled }: {
  sku?: string; wallet?: string; reconcile?: boolean; disabled: boolean;
}) {
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function checkout() {
    if (busy) return;
    setBusy(true);
    setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      const response = await fetch(`/api/billing/consumables/${reconcile ? "reconcile" : wallet ? "simulate" : "checkout"}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, wallet, requestId: requestId.current }),
      });
      const result = await response.json();
      if (response.status === 409) requestId.current = null;
      if (!response.ok) {
        throw new Error(result.error || "Plata de test nu a putut fi inițiată.");
      }
      if (wallet || reconcile) {
        requestId.current = null;
        router.refresh();
      } else if (typeof result.url === "string") {
        window.location.assign(result.url);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={disabled || busy} onClick={checkout}
        className="rounded-lg bg-frz-ink px-4 py-2 text-frz-ink-contrast disabled:opacity-50">
        {reconcile ? (busy ? "Se verifică…" : "Verifică plățile în Stripe")
          : wallet ? (busy ? "Se simulează…" : "Consumă 1 credit în simulare")
          : (busy ? "Se deschide Stripe…" : "Cumpără în Test Mode")}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
