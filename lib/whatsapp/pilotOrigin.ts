export const reviewHost = "frizeo-vercel-git-feature-754e05-marisvasi85-creators-projects.vercel.app";
export const reviewBranch = "feature/frizeo-3-whatsapp-integration";

// Never derive the trusted origin from the request or a wildcard suffix.
export function pilotOrigin(env: Record<string, string | undefined>): string | null {
  if (env.VERCEL_ENV !== "preview" || env.FRIZEO_3_WHATSAPP_ENABLED !== "true" ||
      env.FRIZEO_3_CONSUMABLES === "false" ||
      env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== "https://fanxxytfuhnakfdzwssd.supabase.co") return null;
  if (env.VERCEL_GIT_COMMIT_REF === "staging") return "https://staging.frizeo.ro";
  if (env.VERCEL_GIT_COMMIT_REF === reviewBranch && env.VERCEL_BRANCH_URL === reviewHost &&
      env.WHATSAPP_REVIEW_PREVIEW === "true") return "https://" + reviewHost;
  return null;
}

export function acceptsPilotRequest(req: Request, origin: string | null, webhook = false) {
  return !!origin && new URL(req.url).origin === origin &&
    (webhook || req.headers.get("origin") === origin);
}
