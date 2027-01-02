import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidEmail, normalizeEmail } from "@/lib/auth/credentials";
import { resetPasswordFailure } from "@/lib/auth/passwordReset";
import { getAppUrlForRequest } from "@/lib/app/getAppUrl";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import {
  redactRecipient,
  stagingEmailAllowed,
} from "@/lib/notifications/stagingRecipientGuard";

export async function POST(req: Request) {
  const { email } = await req.json();
  const limited = await enforceRateLimit(req, {
    bucket: "auth-reset-password",
    identifier: normalizeEmail(email || ""),
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;

  if (!isValidEmail(email || "")) {
    return NextResponse.json({ error: "Email invalid." }, { status: 400 });
  }

  if (!stagingEmailAllowed(normalizeEmail(email))) {
    console.error("[staging-notification-blocked]", {
      channel: "auth_email",
      reason: "recipient_not_approved",
      recipient: redactRecipient(email),
    });
    return NextResponse.json(
      { error: "Nu am putut trimite emailul de resetare." },
      { status: 403 },
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.resetPasswordForEmail(
    normalizeEmail(email),
    {
      redirectTo: `${getAppUrlForRequest(req.url)}/auth/callback?next=/reset-password`,
    }
  );

  const failure = resetPasswordFailure(error);
  if (!failure.ok) {
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }

  return NextResponse.json({ success: true });
}
