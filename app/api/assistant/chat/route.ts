import {reserveCredit,finishCredit} from "@/lib/billing/consumables/ledger";
import { NextResponse } from "next/server";
import {
  isAuthError,
  requireTenantAccess,
} from "@/lib/auth/requireTenantAccess";
import {
  isAssistantLlmConfigured,
  isFrizeoAssistantEnabled,
} from "@/lib/assistant/config";
import { buildAssistantToolContext } from "@/lib/assistant/buildToolContext";
import { runAssistantChat } from "@/lib/assistant/runChat";
import type { AssistantChatMessage } from "@/lib/assistant/types";
import { consumePremiumAccess, getPremiumAccess, premiumDenialResponse } from "@/lib/billing/premium";
import { recordPremiumUsage, type ProviderUsage } from "@/lib/billing/premiumUsage";

const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 2000;
export const maxDuration = 90;

export async function POST(req: Request) {
  if (!isFrizeoAssistantEnabled()) {
    return NextResponse.json(
      { error: "Frizeo Assistant este disponibil doar pe staging." },
      { status: 404 },
    );
  }

  const auth = await requireTenantAccess(["owner", "manager", "barber"]);
  if (isAuthError(auth)) return auth;
  const entitlement = await getPremiumAccess(auth.tenantId, "assistant_ai");
  if (!entitlement.allowed) return premiumDenialResponse("assistant_ai");

  if (!isAssistantLlmConfigured()) {
    return NextResponse.json(
      {
        error:
          "Assistant-ul nu e configurat. Setează OPENAI_API_KEY sau GEMINI_API_KEY pe staging.",
      },
      { status: 503 },
    );
  }

  let body: { messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json({ error: "Mesajele sunt obligatorii" }, { status: 400 });
  }

  const messages: AssistantChatMessage[] = [];
  for (const item of body.messages.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      continue;
    }
    const trimmed = content.trim();
    if (!trimmed) continue;
    messages.push({
      role,
      content: trimmed.slice(0, MAX_CONTENT_LENGTH),
    });
  }

  if (messages.length === 0 || messages[messages.length - 1]?.role !== "user") {
    return NextResponse.json(
      { error: "Ultimul mesaj trebuie să fie de la utilizator" },
      { status: 400 },
    );
  }

  const toolContext = await buildAssistantToolContext({
    tenantId: auth.tenantId,
    userId: auth.user.id,
    role: auth.role,
  });
  const requestId = crypto.randomUUID();
  const allowed = await consumePremiumAccess(auth.tenantId, entitlement, requestId);
  if (!allowed.ok) return premiumDenialResponse("assistant_ai", allowed.reason);
  const usage: ProviderUsage[] = [];
  let settled=false;

  try {
    if (entitlement.metered && await reserveCredit(auth.tenantId,"assistant",requestId)!=="reserved")
      return NextResponse.json({error:"Sold Asistent AI insuficient."},{status:402});
    const result = await runAssistantChat(messages, toolContext, (measured) => usage.push(measured));

    if (entitlement.metered) await finishCredit(auth.tenantId,"assistant",requestId,"settled");
    settled=entitlement.metered;
    return NextResponse.json({
      reply: result.reply,
      toolsUsed: result.toolsUsed,
      pendingConfirmation: result.pendingConfirmation ?? null,
    });
  } catch (error: unknown) {
    if (entitlement.metered) await finishCredit(auth.tenantId,"assistant",requestId,"released");
    console.error("assistant/chat failed", error instanceof Error ? error.name : "unknown");
    usage.push({ provider: process.env.OPENAI_API_KEY?.trim() ? "openai" : "gemini", model: null, outcome: "uncertain" });
    const message =
      "Asistentul nu a putut răspunde. Încearcă din nou.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (entitlement.enabled) await Promise.all(usage.map((event, index) => recordPremiumUsage({
      ...event, credits:settled && index===usage.length-1 ? 1 : 0, tenantId: auth.tenantId, userId: auth.user.id, capability: "assistant_ai", key: `${requestId}:${index}`,
    })));
  }
}
