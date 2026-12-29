import { NextResponse } from "next/server";
import { findBookingByReviewCredential } from "@/lib/reviews/reviewAccess";
import { resolveReviewSubjectKey, setReviewPreference } from "@/lib/reviews/reviewSubject";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const action = body?.action;
  if (!token || (action !== "later" && action !== "opt_out")) {
    return NextResponse.json({ error: "Date incomplete." }, { status: 400 });
  }

  const found = await findBookingByReviewCredential(token);
  if (!found?.booking.tenant_id) {
    return NextResponse.json({ error: "Link invalid sau expirat." }, { status: 404 });
  }

  const booking = found.booking;
  const tenantId = booking.tenant_id;
  if (!tenantId) {
    return NextResponse.json({ error: "Link invalid sau expirat." }, { status: 404 });
  }
  const subjectKey =
    (await resolveReviewSubjectKey({
      tenantId,
      email: booking.client_email,
      phone: booking.client_phone,
    })) ?? `booking:${booking.id}`;

  await setReviewPreference({
    tenantId,
    subjectKey,
    action,
  });

  return NextResponse.json({
    message:
      action === "opt_out"
        ? "Nu vei mai primi solicitări de recenzii pentru acest salon."
        : "Te mai întrebăm peste cel puțin 30 de zile.",
  });
}
