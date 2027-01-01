import type { MetadataRoute } from "next";
import { shouldIndexForSearchEngines } from "@/lib/app/environment";
import { getPublicBaseUrl } from "@/lib/seo/getPublicBaseUrl";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await getPublicBaseUrl();

  if (!shouldIndexForSearchEngines()) {
    return {
      rules: {
        userAgent: "*",
        // The review pages remain noindex. No access to admin, booking data or APIs.
        ...(process.env.VERCEL_ENV === "preview" &&
          process.env.VERCEL_GIT_COMMIT_REF === "feature/frizeo-3-whatsapp-integration"
          ? { allow: ["/privacy$", "/terms$", "/data-deletion$"] } : {}),
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/login",
        "/reset-password",
        "/cancel/",
        "/reschedule/",
        "/accept-invite/",
        "/booking/confirmed/",
        "/review/",
        "/barbers",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
