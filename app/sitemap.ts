import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import {
  hostnameFromHeaderStore,
  shouldIndexForSearchEngines,
} from "@/lib/app/environment";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPublicBaseUrl } from "@/lib/seo/getPublicBaseUrl";
import { listDirectoryCities } from "@/lib/seo/directorySalons";
import { hasDirectoryListedMigration } from "@/lib/seo/hasDirectoryListedMigration";
import { phase3Enabled } from "@/lib/marketplace/phase3";

const publicPaths: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/pricing", changeFrequency: "weekly", priority: 0.9 },
  { path: "/marketing-ai", changeFrequency: "monthly", priority: 0.85 },
  { path: "/programari-online-frizerie", changeFrequency: "monthly", priority: 0.85 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.8 },
  { path: "/ghid", changeFrequency: "monthly", priority: 0.75 },
  { path: "/ghid/link-programari-instagram", changeFrequency: "monthly", priority: 0.7 },
  { path: "/ghid/programari-whatsapp", changeFrequency: "monthly", priority: 0.7 },
  { path: "/frizeo-vs-programari-pe-telefon", changeFrequency: "monthly", priority: 0.7 },
  { path: "/signup", changeFrequency: "monthly", priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.7 },
  { path: "/frizerii", changeFrequency: "daily", priority: 0.8 },
  { path: "/frizerii/harta", changeFrequency: "daily", priority: 0.75 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
  { path: "/google-calendar-data", changeFrequency: "yearly", priority: 0.4 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  { path: "/cookies", changeFrequency: "yearly", priority: 0.3 },
  { path: "/stergere-date", changeFrequency: "yearly", priority: 0.4 },
  { path: "/stergere-cont", changeFrequency: "yearly", priority: 0.4 },
  { path: "/anulare-rambursare", changeFrequency: "yearly", priority: 0.4 },
  { path: "/dpa", changeFrequency: "yearly", priority: 0.4 },
];

type ActiveBarberRow = {
  slug: string | null;
  tenant_id: string;
  tenant: { slug: string | null } | { slug: string | null }[] | null;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headerStore = await headers();
  const host = hostnameFromHeaderStore(headerStore);
  if (!shouldIndexForSearchEngines(host)) {
    return [];
  }

  const base = await getPublicBaseUrl();
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = publicPaths.map(
    ({ path, changeFrequency, priority }) => ({
      url: `${base}${path}`,
      lastModified,
      changeFrequency,
      priority,
    }),
  );

  const cities = await listDirectoryCities();
  const cityEntries: MetadataRoute.Sitemap = cities.map((c) => ({
    url: `${base}/frizerii/${c.slug}`,
    lastModified,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const hasDirectoryFlag = await hasDirectoryListedMigration();
  let listedTenantIds: Set<string> | null = null;

  if (hasDirectoryFlag) {
    const { data: listed, error: listedError } = await supabaseAdmin
      .from("tenants")
      .select("id")
      .eq("directory_listed", true);

    if (listedError) {
      console.error("sitemap directory_listed:", listedError);
      return [...staticEntries, ...cityEntries];
    }

    listedTenantIds = new Set((listed || []).map((t) => t.id as string));
    if (listedTenantIds.size === 0) {
      return [...staticEntries, ...cityEntries];
    }
  }

  const activeBarberQuery = supabaseAdmin
    .from("barbers")
    .select(
      `
      slug,
      tenant_id,
      tenant:tenants!inner (
        slug
      )
    `,
    )
    .eq("active", true);
  if (phase3Enabled()) activeBarberQuery.eq("profile_public", true).is("professional_ended_at", null);
  const { data: activeBarbers, error } = await activeBarberQuery;

  if (error) {
    console.error("sitemap salons:", error);
    return [...staticEntries, ...cityEntries];
  }

  const salonSlugs = new Map<string, Date>();
  const barberEntries: MetadataRoute.Sitemap = [];

  for (const row of (activeBarbers || []) as ActiveBarberRow[]) {
    if (listedTenantIds && !listedTenantIds.has(row.tenant_id)) continue;

    const tenantRel = row.tenant;
    const tenantSlug = Array.isArray(tenantRel)
      ? tenantRel[0]?.slug
      : tenantRel?.slug;
    const barberSlug = row.slug?.trim();

    if (!tenantSlug || !barberSlug) continue;

    const modified = lastModified;
    const prev = salonSlugs.get(tenantSlug);
    if (!prev || modified > prev) {
      salonSlugs.set(tenantSlug, modified);
    }

    barberEntries.push({
      url: `${base}/booking/salon/${tenantSlug}/${barberSlug}`,
      lastModified: modified,
      changeFrequency: "daily",
      priority: 0.75,
    });
  }

  const salonEntries: MetadataRoute.Sitemap = [...salonSlugs.entries()].map(
    ([slug, modified]) => ({
      url: `${base}/booking/salon/${slug}`,
      lastModified: modified,
      changeFrequency: "daily" as const,
      priority: 0.85,
    }),
  );

  return [
    ...staticEntries,
    ...cityEntries,
    ...salonEntries,
    ...barberEntries,
  ];
}
