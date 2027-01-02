"use client";

import { openConsentPreferences } from "@/lib/analytics/consent";

type Props = {
  className?: string;
  label?: string;
};

export default function CookiePreferencesButton({
  className = "hover:text-black underline-offset-2 hover:underline",
  label = "Preferințe cookies",
}: Props) {
  return (
    <button type="button" onClick={() => openConsentPreferences()} className={className}>
      {label}
    </button>
  );
}
