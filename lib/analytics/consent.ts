export const CONSENT_STORAGE_KEY = "frizeo_cookie_consent";
export const CONSENT_OPEN_EVENT = "frizeo-consent-open";

export type ConsentChoice = "accepted" | "essential" | "custom";

export type ConsentPreferences = {
  analytics: boolean;
  marketing: boolean;
};

export function parseConsentValue(value: string | null): ConsentPreferences | null {
  if (!value) return null;
  if (value === "accepted") return { analytics: true, marketing: true };
  if (value === "essential") return { analytics: false, marketing: false };
  if (!value.startsWith("custom:")) return null;
  const parts = new Set(value.slice("custom:".length).split(",").filter(Boolean));
  return {
    analytics: parts.has("analytics"),
    marketing: parts.has("marketing"),
  };
}

export function serializeConsent(preferences: ConsentPreferences): string {
  if (preferences.analytics && preferences.marketing) return "accepted";
  if (!preferences.analytics && !preferences.marketing) return "essential";
  const parts = [
    preferences.analytics ? "analytics" : "",
    preferences.marketing ? "marketing" : "",
  ].filter(Boolean);
  return `custom:${parts.join(",")}`;
}

function readPreferences(): ConsentPreferences | null {
  if (typeof window === "undefined") return null;
  return parseConsentValue(localStorage.getItem(CONSENT_STORAGE_KEY));
}

export function hasAnalyticsConsent(): boolean {
  return readPreferences()?.analytics === true;
}

export function hasMarketingConsent(): boolean {
  return readPreferences()?.marketing === true;
}

export function hasAnyOptionalConsent(): boolean {
  const preferences = readPreferences();
  return Boolean(preferences?.analytics || preferences?.marketing);
}

export function getConsentChoice(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem(CONSENT_STORAGE_KEY);
  if (value === "accepted" || value === "essential") return value;
  if (value?.startsWith("custom:")) return "custom";
  return null;
}

export function getConsentPreferences(): ConsentPreferences {
  return readPreferences() ?? { analytics: false, marketing: false };
}

export function saveConsentPreferences(preferences: ConsentPreferences) {
  localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(preferences));
  notifyConsentChange();
}

export function clearConsentChoice() {
  localStorage.removeItem(CONSENT_STORAGE_KEY);
  notifyConsentChange();
}

export function openConsentPreferences() {
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
}

export function notifyConsentChange() {
  window.dispatchEvent(new CustomEvent("frizeo-consent-change"));
}

export function onConsentChange(listener: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CONSENT_STORAGE_KEY) listener();
  };

  window.addEventListener("frizeo-consent-change", listener);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener("frizeo-consent-change", listener);
    window.removeEventListener("storage", handleStorage);
  };
}
