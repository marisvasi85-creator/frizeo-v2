import { isProduction } from "@/lib/app/environment";

const STAGING_SUPABASE_ORIGIN = "https://fanxxytfuhnakfdzwssd.supabase.co";

export class StagingNotificationBlockedError extends Error {
  readonly code = "staging_recipient_blocked";

  constructor(channel: "email" | "sms") {
    super(`staging_recipient_blocked:${channel}`);
    this.name = "StagingNotificationBlockedError";
  }
}

export function isStagingNotificationBlocked(
  error: unknown,
): error is StagingNotificationBlockedError {
  return error instanceof StagingNotificationBlockedError;
}

function supabaseOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
}

/** Staging and preview deliveries stay closed unless the recipient is approved. */
export function stagingDeliveryRestricted(): boolean {
  if (isProduction()) return false;
  const origin = supabaseOrigin();
  if (origin === STAGING_SUPABASE_ORIGIN) return true;
  if (origin === "https://shsompeyazrvswnjmlmw.supabase.co") return false;
  return true;
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function approvedStagingEmails(): string[] {
  return [
    ...splitList(process.env.FRIZEO_STAGING_QA_EMAILS),
    ...splitList(process.env.FRIZEO_3_STAGING_REVIEW_EMAILS),
  ];
}

export function normalizeStagingPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("40")) return digits;
  if (digits.startsWith("0")) return `40${digits.slice(1)}`;
  return digits;
}

export function approvedStagingPhones(): string[] {
  return splitList(process.env.FRIZEO_STAGING_QA_PHONES).map(normalizeStagingPhone);
}

export function stagingEmailAllowed(email: string): boolean {
  if (!stagingDeliveryRestricted()) return true;
  const normalized = email.trim().toLowerCase();
  const approved = approvedStagingEmails();
  return approved.length > 0 && approved.includes(normalized);
}

export function stagingPhoneAllowed(phone: string): boolean {
  if (!stagingDeliveryRestricted()) return true;
  const normalized = normalizeStagingPhone(phone);
  const approved = approvedStagingPhones();
  return approved.length > 0 && approved.includes(normalized);
}

export function redactRecipient(value: string): string {
  const trimmed = value.trim();
  const at = trimmed.indexOf("@");
  if (at > 0) return `***${trimmed.slice(at)}`;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 4) return `***${digits.slice(-2)}`;
  return "***";
}

export function assertStagingEmailRecipient(email: string): void {
  if (stagingEmailAllowed(email)) return;
  console.error("[staging-notification-blocked]", {
    channel: "email",
    reason: approvedStagingEmails().length === 0 ? "qa_allowlist_missing" : "recipient_not_approved",
    recipient: redactRecipient(email),
  });
  throw new StagingNotificationBlockedError("email");
}

export function assertStagingPhoneRecipient(phone: string): void {
  if (stagingPhoneAllowed(phone)) return;
  console.error("[staging-notification-blocked]", {
    channel: "sms",
    reason: approvedStagingPhones().length === 0 ? "qa_allowlist_missing" : "recipient_not_approved",
    recipient: redactRecipient(phone),
  });
  throw new StagingNotificationBlockedError("sms");
}
