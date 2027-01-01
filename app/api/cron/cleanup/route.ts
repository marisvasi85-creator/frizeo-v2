import { NextResponse } from "next/server";
import { skipBackgroundJobsIfDisabled } from "@/lib/app/backgroundJobs";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAuthorizedCron } from "@/lib/cron/isAuthorizedCron";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { reconcilePaymentQueue } from "@/lib/payments/bookingPayments";

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const skipped = skipBackgroundJobsIfDisabled(req, "cron-cleanup");
  if (skipped) return skipped;

  try {
    const now = new Date().toISOString();

    const cleanup = supabaseAdmin
      .from("bookings")
      .delete()
      .eq("status", "pending")
      .lt("expires_at", now);
    if (isIsolatedStaging()) cleanup.eq("frizeo5_payment_required", false);
    const { error } = await cleanup;

    if (error) {
      console.error("CLEANUP ERROR:", error);

      return NextResponse.json(
        { error: "Cleanup failed" },
        { status: 500 }
      );
    }

    await supabaseAdmin
      .from("api_rate_limits")
      .delete()
      .lt(
        "window_started_at",
        new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      );

    if (isIsolatedStaging()) await reconcilePaymentQueue();
    return NextResponse.json({
      success: true,
    });

  } catch (err) {
    console.error("CLEANUP CRASH:", err);

    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
