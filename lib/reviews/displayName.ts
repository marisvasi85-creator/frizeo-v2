/** Public label only. Stored author_name is left unchanged. */
export function publicReviewerName(name: string | null | undefined): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "Client";
  if (parts.length === 1) return parts[0];
  const initial = parts[parts.length - 1].charAt(0).toLocaleUpperCase("ro-RO");
  return `${parts[0]} ${initial}.`;
}

export function clientFirstName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/).filter(Boolean)[0];
  return first || "Client";
}
