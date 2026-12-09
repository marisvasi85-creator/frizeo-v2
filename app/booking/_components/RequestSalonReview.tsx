"use client";

import { useState } from "react";

export default function RequestSalonReview({ slug }: { slug: string }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/reviews/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Încearcă din nou mai târziu.");
        return;
      }
      setMessage(
        data.message ||
          "Dacă există o programare eligibilă asociată acestei adrese de email, vei primi un link pentru a lăsa o recenzie.",
      );
      setEmail("");
    } catch {
      setError("Eroare de rețea.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 rounded-2xl border border-frz-line bg-frz-fog p-4 text-left space-y-3"
    >
      <p className="font-medium text-frz-ink">Lasă o recenzie</p>
      <p className="text-sm text-frz-muted">
        Introdu emailul folosit la programare. Îți trimitem un link personal,
        după ce vizita s-a încheiat.
      </p>
      <label className="block text-sm text-frz-ink" htmlFor="review-email">
        Email
      </label>
      <input
        id="review-email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="w-full rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm text-frz-ink"
      />
      <button
        type="submit"
        disabled={loading}
        className="rounded-xl bg-frz-ink px-4 py-2 text-sm font-medium text-frz-ink-contrast disabled:opacity-60"
      >
        {loading ? "Se verifică..." : "Lasă o recenzie"}
      </button>
      {message ? <p className="text-sm text-frz-ink">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </form>
  );
}
