/**
 * Contact keys for salon reviews. There is no salon-level client id.
 * Barber access stores a normalized phone per barber; that list is not a person.
 * The client name is never part of the key.
 */

export function normalizeReviewEmail(
  value: string | null | undefined,
): string | null {
  const email = value?.trim().toLowerCase() ?? "";
  if (!email || email.length > 200 || !email.includes("@")) return null;
  if (email.startsWith("@") || email.endsWith("@")) return null;
  return email;
}

/** Same shape as public.normalize_ro_phone: 40 plus 9 digits, or null. */
export function normalizeReviewPhone(
  value: string | null | undefined,
): string | null {
  const digits = (value ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  let normalized = digits;
  if (normalized.startsWith("0040")) normalized = normalized.slice(2);
  else if (normalized.startsWith("0")) normalized = `40${normalized.slice(1)}`;
  else if (normalized.length === 9 && normalized.startsWith("7")) {
    normalized = `40${normalized}`;
  }
  return /^40[0-9]{9}$/.test(normalized) ? normalized : null;
}

/**
 * One key per booking. Email wins. A phone is used only when this booking has
 * no email and that phone was never stored next to an email at the salon.
 * A shared phone is not merged with another person's email.
 * Different names on the same phone also leave the bookings separate.
 * The name is never stored in the key.
 */
export function reviewSubjectKey(input: {
  email?: string | null;
  phone?: string | null;
  emailsOnPhone?: Array<string | null | undefined>;
  namesOnPhone?: Array<string | null | undefined>;
}): string | null {
  const email = normalizeReviewEmail(input.email);
  if (email) return `email:${email}`;
  const phone = normalizeReviewPhone(input.phone);
  if (!phone) return null;
  const distinctEmails = new Set(
    (input.emailsOnPhone ?? [])
      .map((value) => normalizeReviewEmail(value))
      .filter((value): value is string => Boolean(value)),
  );
  if (distinctEmails.size > 0) return null;
  const names = new Set(
    (input.namesOnPhone ?? [])
      .map((value) => value?.trim().toLowerCase().replace(/\s+/g, " ") ?? "")
      .filter((value) => value.length > 0),
  );
  if (names.size > 1) return null;
  return `phone:${phone}`;
}
