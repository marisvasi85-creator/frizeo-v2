import { NextResponse } from "next/server";
import { skipBackgroundJobsIfDisabled } from "@/lib/app/backgroundJobs";
import { isAuthorizedCron } from "@/lib/cron/isAuthorizedCron";
import { processAutomaticReviewInvites } from "@/lib/reviews/reviewInvites";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const skipped = skipBackgroundJobsIfDisabled(request, "salon-review-invites");
  if (skipped) return skipped;

  try {
    const result = await processAutomaticReviewInvites(20);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[salon-review-invites] batch failed", error instanceof Error ? error.name : "error");
    return NextResponse.json(
      { error: "Salon review invite worker failed." },
      { status: 500 },
    );
  }
}
