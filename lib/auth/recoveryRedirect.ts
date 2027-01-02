/**
 * Supabase falls back to the Site URL when the requested reset redirect
 * is not allowlisted. The recovery code then arrives on `/` and the
 * password form never opens. Forward that code to the auth callback.
 */
export function recoveryCallbackUrl(
  requestUrl: string,
  code: string | null,
): string | null {
  const trimmed = code?.trim() ?? "";
  if (!trimmed) return null;

  const url = new URL(requestUrl);
  if (url.pathname !== "/") return null;

  url.pathname = "/auth/callback";
  url.search = "";
  url.searchParams.set("next", "/reset-password");
  url.searchParams.set("code", trimmed);
  return url.toString();
}
