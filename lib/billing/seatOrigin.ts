const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function hostname(url: URL): string {
  return url.hostname.trim().toLowerCase();
}

function portOf(url: URL): string {
  if (url.port) return url.port;
  return url.protocol === "https:" ? "443" : "80";
}

/** CSRF check for seat changes: same app origin, including local host aliases. */
export function isAllowedSeatBillingOrigin(
  originHeader: string | null,
  requestUrl: string,
): boolean {
  if (!originHeader) return false;
  try {
    const origin = new URL(originHeader);
    const request = new URL(requestUrl);
    const originHost = hostname(origin);
    const requestHost = hostname(request);
    if (LOCAL_HOSTS.has(originHost) && LOCAL_HOSTS.has(requestHost)) {
      return portOf(origin) === portOf(request);
    }
    return origin.origin === request.origin;
  } catch {
    return false;
  }
}
