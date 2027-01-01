"use client";

import { useState } from "react";
import { REVIEW_COMMENT_MAX } from "@/lib/reviews/comment";

export default function ReviewForm({
  token,
  salonName,
  clientName,
  salonPath,
  logoUrl,
  mode = "create",
  initialRating = null,
  initialComment = "",
  barberName = null,
  initialBarberRating = null,
  authorReview = false,
}: {
  token: string;
  salonName: string;
  clientName: string;
  salonPath: string;
  logoUrl?: string | null;
  mode?: "create" | "update";
  initialRating?: number | null;
  initialComment?: string;
  barberName?: string | null;
  initialBarberRating?: number | null;
  authorReview?: boolean;
}) {
  const [rating, setRating] = useState<number | null>(
    mode === "update" ? initialRating : null,
  );
  const [comment, setComment] = useState(mode === "update" ? initialComment : "");
  const [barberRating, setBarberRating] = useState<number | null>(initialBarberRating);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [preference, setPreference] = useState("");
  const [authorName, setAuthorName] = useState("");

  async function prefer(action: "later" | "opt_out") {
    setError("");
    const res = await fetch("/api/reviews/preference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Nu am putut salva preferința.");
      return;
    }
    setPreference(data.message || "Am salvat preferința.");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((rating == null && barberRating == null) || loading) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/reviews/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, rating, barberRating, comment, authorReview, authorName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Nu am putut salva recenzia.");
        return;
      }
      setDone(
        data.published === false
          ? "Am actualizat recenzia. Ea rămâne în afara paginii publice până la moderare."
          : data.mode === "update"
            ? "Am actualizat recenzia. Mulțumim."
            : "Mulțumim. Recenzia ta a fost salvată.",
      );
    } catch {
      setError("Eroare de rețea.");
    } finally {
      setLoading(false);
    }
  }

  if (preference) {
    return <p className="text-center text-frz-ink">{preference}</p>;
  }

  if (done) {
    return (
      <div className="text-center space-y-4">
        <p className="text-lg font-medium text-emerald-700">{done}</p>
        <a
          href={salonPath}
          className="inline-block bg-frz-ink text-frz-ink-contrast px-5 py-2.5 rounded-xl text-sm"
        >
          Vezi pagina salonului
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="text-center">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            className="mx-auto mb-4 h-16 w-16 rounded-2xl object-cover"
          />
        ) : null}
        <p className="text-sm text-frz-muted">Recenzie pentru</p>
        <h1 className="text-2xl font-semibold mt-1 text-frz-ink">{salonName}</h1>
        <p className="text-sm text-frz-muted mt-1">{authorReview ? "Autor verificat prin email" : `Salut, ${clientName}`}</p>
        {mode === "update" ? (
          <p className="text-sm text-frz-ink mt-3">
            Ai deja o recenzie la acest salon. O poți actualiza.
          </p>
        ) : null}
      </div>

      {authorReview && <label className="block text-sm">Numele afișat
        <input required maxLength={80} className="mt-1 w-full rounded-lg border p-2" value={authorName}
          onChange={(event) => setAuthorName(event.target.value)} />
      </label>}
      <fieldset>
        <legend className="text-sm font-medium mb-2 text-frz-ink">Nota pentru salon (opțional)</legend>
        <div className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-pressed={rating === n}
              aria-label={`${n} din 5 stele`}
              className={`w-11 h-11 rounded-full border text-lg ${
                rating != null && rating >= n
                  ? "bg-frz-ink text-frz-ink-contrast border-frz-ink"
                  : "bg-frz-card text-frz-muted border-frz-line"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="text-xs text-frz-muted mt-2 text-center">
          Alege o notă de la 1 la 5. Nota nu este selectată dinainte.
        </p>
      </fieldset>

      {barberName ? (
        <fieldset>
          <legend className="text-sm font-medium mb-2 text-frz-ink">
            Nota pentru {barberName} (opțional)
          </legend>
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBarberRating(n)}
                aria-pressed={barberRating === n}
                aria-label={`${n} din 5 stele pentru ${barberName}`}
                className={`w-11 h-11 rounded-full border text-lg ${
                  barberRating != null && barberRating >= n
                    ? "bg-frz-ink text-frz-ink-contrast border-frz-ink"
                    : "bg-frz-card text-frz-muted border-frz-line"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="text-xs text-frz-muted mt-2 text-center">
            Evaluarea frizerului este separată de evaluarea salonului.
          </p>
        </fieldset>
      ) : null}

      <div>
        <label className="text-sm font-medium text-frz-ink" htmlFor="comment">
          Comentariu (opțional)
        </label>
        <textarea
          id="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          maxLength={REVIEW_COMMENT_MAX}
          className="mt-2 w-full border border-frz-line bg-frz-card rounded-xl px-3 py-2 text-sm text-frz-ink"
          placeholder="Cum a fost experiența?"
        />
        <p className="text-xs text-frz-muted mt-1 text-right">
          {comment.length}/{REVIEW_COMMENT_MAX}
        </p>
      </div>

      <p className="text-sm text-frz-muted">
        Recenzia se publică pe pagina salonului sau frizerului, cu prenumele și inițiala
        numelui. Nu se afișează emailul sau telefonul.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading || (rating == null && barberRating == null)}
        className="w-full bg-frz-ink text-frz-ink-contrast py-3 rounded-xl font-medium disabled:opacity-60"
      >
        {loading ? "Se trimite…" : mode === "update" ? "Actualizează recenzia" : "Trimite recenzia"}
      </button>
      {mode === "create" && !authorReview ? (
        <div id="preferinte" className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => prefer("later")}
            className="w-full border border-frz-line py-3 rounded-xl text-sm"
          >
            Poate mai târziu
          </button>
          <button
            type="button"
            onClick={() => prefer("opt_out")}
            className="w-full text-sm text-frz-muted underline"
          >
            Nu mai doresc să primesc solicitări de recenzii
          </button>
        </div>
      ) : null}
    </form>
  );
}
