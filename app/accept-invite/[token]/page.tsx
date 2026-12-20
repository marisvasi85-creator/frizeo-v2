"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import PasswordRequirements from "@/app/components/auth/PasswordRequirements";
import {
  isValidPassword,
  PASSWORD_REQUIREMENTS_MESSAGE,
} from "@/lib/auth/credentials";

export default function AcceptInvitePage() {
  const params = useParams();
  const router = useRouter();

  const token = params.token as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [error, setError] = useState("");
  const [existingAccountAllowed, setExistingAccountAllowed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    async function loadInvitation() {
      try {
        const res = await fetch(
          `/api/barbers/accept-invite?token=${encodeURIComponent(token)}`
        );

        const data = await res.json();

        if (!res.ok || data.error) {
          setError(
            data.error || "Invitație invalidă"
          );
          return;
        }

        setFullName(
          data.invitation.full_name || ""
        );

        setEmail(
          data.invitation.email || ""
        );
        setExistingAccountAllowed(data.existingAccountAllowed === true);
      } catch {
        setError(
          "Nu s-a putut încărca invitația"
        );
      } finally {
        setLoading(false);
      }
    }

    loadInvitation();
  }, [token]);

  async function acceptInvite(useExistingAccount = false) {
    setError("");

    if (!useExistingAccount && !isValidPassword(password)) {
      setError(PASSWORD_REQUIREMENTS_MESSAGE);
      return;
    }

    if (!useExistingAccount && password !== confirmPassword) {
      setError("Parolele nu coincid");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(
        "/api/barbers/accept-invite",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            token,
            ...(useExistingAccount ? { useExistingAccount } : { password }),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(
          data.error ||
            "Nu s-a putut crea contul"
        );

        setSaving(false);
        return;
      }

      if (useExistingAccount) {
        window.location.assign("/admin/professional");
        return;
      }

      alert(
        "Cont creat cu succes. Te poți autentifica."
      );

      router.push("/login");
    } catch {
      setError("Eroare server");
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-frz-fog text-frz-ink">
        Se încarcă...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-frz-fog px-4">

      <div className="w-full max-w-sm bg-frz-card border border-frz-line rounded-2xl p-6 shadow-frz space-y-4">

        <div className="text-center">
          <h1 className="text-frz-ink text-2xl font-semibold">
            Acceptă invitația
          </h1>

          <p className="text-frz-ink/60 text-sm mt-1">
            Creează contul de frizer
          </p>
        </div>

        {error && (
          <div className="text-red-700 text-sm text-center">
            {error}
          </div>
        )}

        <input
          value={fullName}
          disabled
          className="w-full bg-frz-fog border border-frz-line text-frz-ink/60 rounded-lg px-4 py-3"
        />

        <input
          value={email}
          disabled
          className="w-full bg-frz-fog border border-frz-line text-frz-ink/60 rounded-lg px-4 py-3"
        />

        {existingAccountAllowed && (
          <section className="space-y-3 rounded-lg border border-frz-line p-3 text-sm">
            <a href={`/login?invite=${encodeURIComponent(token)}`} className="underline">Intră în contul Frizeo existent</a>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              Accept invitația. Dacă sunt deja afiliat unui salon, confirm încheierea afilierii curente.
            </label>
            <button type="button" className="underline disabled:opacity-50" disabled={saving || !confirmed}
              onClick={() => acceptInvite(true)}>Acceptă cu contul existent</button>
          </section>
        )}

        <input
          type="password"
          placeholder="Parolă"
          value={password}
          onChange={(e) =>
            setPassword(e.target.value)
          }
          className="w-full bg-frz-fog border border-frz-line text-frz-ink rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-frz-ink/10 placeholder:text-frz-ink/40"
        />

        <input
          type="password"
          placeholder="Confirmă parola"
          value={confirmPassword}
          onChange={(e) =>
            setConfirmPassword(
              e.target.value
            )
          }
          className="w-full bg-frz-fog border border-frz-line text-frz-ink rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-frz-ink/10 placeholder:text-frz-ink/40"
        />

        <PasswordRequirements password={password} />

        <button
          onClick={() => acceptInvite()}
          disabled={saving}
          className="w-full bg-frz-ink text-frz-ink-contrast font-semibold py-3 rounded-lg hover:bg-frz-ink-soft transition"
        >
          {saving
            ? "Se creează..."
            : "Acceptă invitația"}
        </button>

      </div>

    </div>
  );
}
