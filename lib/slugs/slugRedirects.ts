import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hasSlugRedirectsMigration } from "./hasSlugRedirectsMigration";
import type { BarberLocationFields, LocationFields } from "@/lib/location/types";

type TenantRow = LocationFields & {
  id: string;
  name: string;
  slug: string;
  phone?: string | null;
  description?: string | null;
  logo_url?: string | null;
  address?: string | null;
  online_booking_enabled?: boolean;
};

type BarberRow = BarberLocationFields & {
  id: string;
  display_name?: string | null;
  slug: string;
  avatar_url?: string | null;
  profile_public?: boolean;
  professional_id?: string | null;
  booking_access_mode?: "open" | "approval_required" | "approved_only" | null;
};

export type ResolvedTenantSlug = {
  tenant: TenantRow;
  canonicalSlug: string;
  redirected: boolean;
};

export type ResolvedBarberSlug = {
  barber: BarberRow;
  canonicalSlug: string;
  redirected: boolean;
};

async function findTenantRedirect(oldSlug: string) {
  if (!(await hasSlugRedirectsMigration())) {
    return null;
  }

  const { data: redirect } = await supabaseAdmin
    .from("slug_redirects")
    .select("entity_id")
    .eq("entity_type", "tenant")
    .eq("old_slug", oldSlug)
    .maybeSingle();

  if (!redirect) {
    return null;
  }

  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("*")
    .eq("id", redirect.entity_id)
    .maybeSingle();

  if (!tenant?.slug) {
    return null;
  }

  return tenant as TenantRow;
}

async function findBarberRedirect(
  tenantId: string,
  oldSlug: string
) {
  if (!(await hasSlugRedirectsMigration())) {
    return null;
  }

  const { data: redirect } = await supabaseAdmin
    .from("slug_redirects")
    .select("entity_id")
    .eq("entity_type", "barber")
    .eq("tenant_id", tenantId)
    .eq("old_slug", oldSlug)
    .maybeSingle();

  if (!redirect) {
    return null;
  }

  const { data: barber } = await supabaseAdmin
    .from("barbers")
    .select("*")
    .eq("id", redirect.entity_id)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .maybeSingle();

  if (!barber?.slug) {
    return null;
  }

  return barber as BarberRow;
}

export const resolveTenantBySlug = cache(
  async (slug: string): Promise<ResolvedTenantSlug | null> => {
    const { data: direct } = await supabaseAdmin
      .from("tenants")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (direct) {
      return {
        tenant: direct as TenantRow,
        canonicalSlug: direct.slug,
        redirected: false,
      };
    }

    const redirectedTenant = await findTenantRedirect(slug);

    if (!redirectedTenant) {
      return null;
    }

    return {
      tenant: redirectedTenant,
      canonicalSlug: redirectedTenant.slug,
      redirected: true,
    };
  },
);

export const resolveBarberBySlug = cache(
  async (
    tenantId: string,
    barberSlug: string,
  ): Promise<ResolvedBarberSlug | null> => {
    const { data: direct } = await supabaseAdmin
      .from("barbers")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("slug", barberSlug)
      .eq("active", true)
      .maybeSingle();

    if (direct) {
      return {
        barber: direct as BarberRow,
        canonicalSlug: direct.slug,
        redirected: false,
      };
    }

    const redirectedBarber = await findBarberRedirect(tenantId, barberSlug);

    if (!redirectedBarber) {
      return null;
    }

    return {
      barber: redirectedBarber,
      canonicalSlug: redirectedBarber.slug,
      redirected: true,
    };
  },
);

export async function recordSlugRedirect(input: {
  entityType: "tenant" | "barber";
  entityId: string;
  oldSlug: string;
  tenantId?: string;
}): Promise<boolean> {
  if (!(await hasSlugRedirectsMigration())) {
    return false;
  }

  const oldSlug = input.oldSlug.trim().toLowerCase();

  if (!oldSlug) {
    return false;
  }

  let existingQuery = supabaseAdmin
    .from("slug_redirects")
    .select("id, entity_id")
    .eq("entity_type", input.entityType)
    .eq("old_slug", oldSlug);

  if (input.entityType === "barber") {
    existingQuery = existingQuery.eq("tenant_id", input.tenantId ?? "");
  }

  const { data: existing } = await existingQuery.maybeSingle();

  if (existing) {
    if (existing.entity_id === input.entityId) {
      return true;
    }

    const { error: updateError } = await supabaseAdmin
      .from("slug_redirects")
      .update({ entity_id: input.entityId })
      .eq("id", existing.id);

    if (updateError) {
      console.error("recordSlugRedirect update:", updateError);
      return false;
    }

    return true;
  }

  const payload =
    input.entityType === "tenant"
      ? {
          entity_type: "tenant" as const,
          entity_id: input.entityId,
          old_slug: oldSlug,
          tenant_id: null,
        }
      : {
          entity_type: "barber" as const,
          entity_id: input.entityId,
          old_slug: oldSlug,
          tenant_id: input.tenantId ?? null,
        };

  const { error } = await supabaseAdmin.from("slug_redirects").insert(payload);

  if (error) {
    console.error("recordSlugRedirect:", error);
    return false;
  }

  return true;
}

export async function clearOwnSlugRedirect(input: {
  entityType: "tenant" | "barber";
  entityId: string;
  slug: string;
  tenantId?: string;
}): Promise<void> {
  if (!(await hasSlugRedirectsMigration())) {
    return;
  }

  const slug = input.slug.trim().toLowerCase();
  if (!slug) return;

  let query = supabaseAdmin
    .from("slug_redirects")
    .delete()
    .eq("entity_type", input.entityType)
    .eq("entity_id", input.entityId)
    .eq("old_slug", slug);

  if (input.entityType === "barber") {
    query = query.eq("tenant_id", input.tenantId ?? "");
  }

  const { error } = await query;

  if (error) {
    console.error("clearOwnSlugRedirect:", error);
  }
}

export async function countRecentSlugChanges(input: {
  entityType: "tenant" | "barber";
  entityId: string;
  sinceIso: string;
}): Promise<number> {
  if (!(await hasSlugRedirectsMigration())) {
    return 0;
  }

  const { count, error } = await supabaseAdmin
    .from("slug_redirects")
    .select("id", { count: "exact", head: true })
    .eq("entity_type", input.entityType)
    .eq("entity_id", input.entityId)
    .gte("created_at", input.sinceIso);

  if (error) {
    console.error("countRecentSlugChanges:", error);
    return 0;
  }

  return count ?? 0;
}
