type Failure = "rejected" | "timeout" | "network" | "uncertain";
type MetaError = {
  code?: unknown; error_subcode?: unknown; message?: unknown;
  fbtrace_id?: unknown; is_transient?: unknown;
};

function numeric(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 99999999 ? value : null;
}

// Never log arbitrary provider text, even after regex redaction. Meta may echo
// names, credentials, phone numbers and user-supplied template parameters.
const safePhrases = [
  "Invalid parameter", "Invalid OAuth access token", "Error validating access token",
  "Unsupported post request", "Permissions error", "Access denied",
  "Message undeliverable", "Business account locked", "Payment issue",
  "Business eligibility payment issue", "Recipient phone number not in allowed list",
  "Template name does not exist in the translation", "Template name does not exist",
  "Number of parameters does not match the expected number of params",
  "Parameter value is not valid", "Required parameter is missing",
  "Parameter format does not match format in the created template",
  "Template is paused", "Template is disabled", "Rate limit hit",
  "Service unavailable", "An unknown error has occurred"
];
function safeMessage(raw: unknown) {
  const clean = typeof raw === "string" ? raw.slice(0,256).replace(/^\s*(?:\(#\d+\)\s*)?/, "").toLowerCase() : "";
  return safePhrases.find(phrase => clean.startsWith(phrase.toLowerCase())) ?? "Meta error (details withheld)";
}

function safeId(value: unknown, token?: string) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value) &&
    /[a-z]/i.test(value) && !/^(?:EAA|Bearer|access_token|sk_|eyJ)|\d{9}/i.test(value) &&
    !(token && value.includes(token)) ? value : null;
}

export class MetaRequestError extends Error {
  readonly http: number | null;
  readonly code: number | null;
  readonly subcode: number | null;
  readonly category: Failure;
  readonly requestId: string;

  constructor(category: Failure, response?: Response, data?: MetaError, token?: string) {
    const code = numeric(data?.code);
    super(code === 190 ? "meta_invalid_token" : "meta_request_failed");
    this.category = category;
    this.http = response?.status ?? null;
    this.code = code;
    this.subcode = numeric(data?.error_subcode);
    const traceId = safeId(data?.fbtrace_id,token) ?? safeId(response?.headers.get("x-fb-trace-id"),token);
    this.requestId = safeId(response?.headers.get("x-fb-request-id"),token) ??
      safeId(response?.headers.get("x-request-id"),token) ?? traceId ?? "local-" + crypto.randomUUID();
    console.warn("wa_meta_failure", {
      category, http: this.http, code, subcode: this.subcode,
      message: data ? safeMessage(data.message) : category === "timeout" ? "Request timed out" :
        category === "network" ? "Network error" : "Unconfirmed Meta response",
      requestId: this.requestId, traceId
    });
  }
}

export async function metaResponse(request: () => Promise<Response>, token?: string, sending = false) {
  let response: Response | undefined;
  let body;
  try {
    response = await request();
    body = await response.json();
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timeout = name === "TimeoutError";
    throw new MetaRequestError(timeout ? "timeout" : error instanceof TypeError ? "network" : "uncertain", response, undefined, token);
  }
  if (!response.ok || body?.error) {
    const failure: MetaError | undefined = body?.error;
    // A malformed response, a timeout or a transient/server error is not proof of rejection.
    const rejected = [400,401,403,404,422].includes(response.status) &&
      (numeric(failure?.code) ?? 0) > 0 && (failure?.is_transient === undefined || failure.is_transient === false) &&
      typeof failure?.message === "string" && !!failure.message.trim() && !body?.messages && !body?.message_id;
    throw new MetaRequestError(rejected ? "rejected" : "uncertain", response, failure, token);
  }
  if (sending && (!Array.isArray(body?.messages) || body.messages.length !== 1 ||
      typeof body.messages[0]?.id !== "string" || !/^wamid\.[A-Za-z0-9_+=/-]+$/.test(body.messages[0].id))) {
    throw new MetaRequestError("uncertain", response, undefined, token);
  }
  return body;
}

// Do not reschedule an attempted send. A preflight failure has not sent anything.
export class WhatsAppAttemptError extends Error {
  constructor(category: Failure) {
    super("whatsapp_" + category);
  }
}
