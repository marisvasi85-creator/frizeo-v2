import { canManageSalonReviews } from "@/lib/reviews/moderation";

/** Shared admin navigation — owner admin vs owner+barber vs invited barber. */

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  /** Barber workstation pages (profile, services, schedule). */
  requiresBarber?: boolean;
};

type PremiumNavOptions = { premiumSuiteEnabled?: boolean; premiumCostsEnabled?: boolean; paymentsEnabled?: boolean };

/** Salon management — visible to every owner. */
export const OWNER_ADMIN_ITEMS: AdminNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/admin/bookings", label: "Programări", icon: "📋" },
  { href: "/admin/client-access", label: "Acces clienți", icon: "🔐" },
  { href: "/admin/reports", label: "Rapoarte", icon: "📊" },
  { href: "/admin/notifications", label: "Notificări", icon: "🔔" },
  { href: "/admin/barbers", label: "Frizeri", icon: "👥" },
  { href: "/admin/salon", label: "Salon", icon: "🏪" },
  { href: "/admin/settings/integrations", label: "Integrări", icon: "🔌" },
  { href: "/admin/marketing/publish", label: "Publicare", icon: "📣" },
  { href: "/admin/integrations", label: "Integration Lab", icon: "🧪" },
  { href: "/admin/marketing-ai", label: "Marketing AI", icon: "✨" },
  { href: "/admin/assistant", label: "Assistant", icon: "🤖" },
  { href: "/admin/platform-assistant", label: "Growth AI", icon: "🛠️" },
  { href: "/admin/reviews", label: "Recenzii salon", icon: "⭐" },
  { href: "/admin/testimonials", label: "Recenzii", icon: "⭐" },
  { href: "/admin/review-reports", label: "Raportări recenzii", icon: "🚩" },
  { href: "/api/email/sso", label: "Frizeo Email", icon: "📧" },
  { href: "/admin/billing", label: "Abonament", icon: "💎" },
  { href: "/admin/accounting", label: "Contabilitate", icon: "📒" },
  { href: "/admin/dpa", label: "Acord date", icon: "📄" },
  { href: "/admin/account", label: "Cont", icon: "🛡️" },
  { href: "/admin/account-deletions", label: "Ștergeri cont", icon: "🗑️" },
  { href: "/admin/billing-refunds", label: "Refund Stripe", icon: "↩️" },
];

/** Personal barber tools — only when the user takes bookings. */
export const BARBER_WORKSTATION_ITEMS: AdminNavItem[] = [
  {
    href: "/admin/services",
    label: "Servicii",
    icon: "✂️",
    requiresBarber: true,
  },
  {
    href: "/admin/settings",
    label: "Program de lucru",
    icon: "🗓️",
    requiresBarber: true,
  },
  {
    href: "/admin/profile",
    label: "Profil frizer",
    icon: "👤",
    requiresBarber: true,
  },
];

/**
 * Invited barber — workstation + own bookings/reports.
 * Notificări / Salon / Billing / Frizeri = doar owner (setări de salon).
 * Marketing AI + Assistant = da (promovare + ajutor programări).
 */
export const INVITED_BARBER_ITEMS: AdminNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/admin/bookings", label: "Programări", icon: "📋" },
  { href: "/admin/reviews", label: "Recenzii salon", icon: "⭐" },
  { href: "/admin/my-reviews", label: "Evaluările mele", icon: "⭐" },
  { href: "/admin/client-access", label: "Acces clienți", icon: "🔐" },
  { href: "/admin/reports", label: "Rapoarte", icon: "📊" },
  ...BARBER_WORKSTATION_ITEMS,
  { href: "/admin/marketing-ai", label: "Marketing AI", icon: "✨" },
  { href: "/admin/assistant", label: "Assistant", icon: "🤖" },
  { href: "/admin/account", label: "Cont", icon: "🛡️" },
];

/** Client reviews of this salon. Creators see them only as owner or manager. */
export function canViewSalonReviews(role: string | null): boolean {
  return canManageSalonReviews(role);
}

export function buildAdminNavItems(options: PremiumNavOptions & {
  role: string | null;
  actsAsBarber: boolean;
  assistantEnabled?: boolean;
  platformAssistantEnabled?: boolean;
  platformTestimonialsEnabled?: boolean;
  platformReviewReportsEnabled?: boolean;
  frizeoEmailEnabled?: boolean;
  accountDeletionsEnabled?: boolean;
  accountingEnabled?: boolean;
  billingRefundsEnabled?: boolean;
  integrationLabEnabled?: boolean;
  marketplaceEnabled?: boolean;
}): AdminNavItem[] {
  const {
    role,
    actsAsBarber,
    assistantEnabled = false,
    platformAssistantEnabled = false,
    platformTestimonialsEnabled = false,
    platformReviewReportsEnabled = false,
    frizeoEmailEnabled = false,
    accountDeletionsEnabled = false,
    accountingEnabled = false,
    billingRefundsEnabled = false,
    integrationLabEnabled = false,
    marketplaceEnabled = false,
  } = options;

  let items: AdminNavItem[];

  if (role === "owner") {
    items = actsAsBarber
      ? interleaveOwnerWithBarberTools()
      : [...OWNER_ADMIN_ITEMS];
  } else if (role === "manager") {
    items = [
      ...INVITED_BARBER_ITEMS,
      { href: "/admin/settings/integrations", label: "Integrări", icon: "🔌" },
      { href: "/admin/marketing/publish", label: "Publicare", icon: "📣" },
    ];
  } else {
    items = [...INVITED_BARBER_ITEMS];
  }
  if (marketplaceEnabled && (actsAsBarber || role === "owner")) {
    items.push({ href: "/admin/professional", label: "Profil profesional", icon: "👤" });
    if (actsAsBarber && !items.some((item) => item.href === "/admin/my-reviews")) {
      items.push({ href: "/admin/my-reviews", label: "Evaluările mele", icon: "⭐" });
    }
  }
  if (options.premiumSuiteEnabled && (role === "owner" || role === "manager")) {
    items.push({ href: "/admin/premium/email", label: "Email salon", icon: "📧" });
  }
  if (options.premiumSuiteEnabled && options.premiumCostsEnabled) {
    items.push({ href: "/admin/premium/costs", label: "Costuri premium", icon: "📊" });
  }
  if (options.paymentsEnabled && role === "owner") {
    items.push({ href: "/admin/payments", label: "Plăți și avansuri", icon: "💳" });
  }

  return items.filter((item) => {
    if (item.href === "/admin/my-reviews") return actsAsBarber;
    if (item.href === "/admin/assistant") return assistantEnabled;
    if (item.href === "/admin/platform-assistant") {
      return platformAssistantEnabled;
    }
    if (item.href === "/admin/testimonials") {
      return platformTestimonialsEnabled;
    }
    if (item.href === "/admin/review-reports") {
      return platformReviewReportsEnabled;
    }
    if (item.href === "/admin/reviews") {
      return canViewSalonReviews(role);
    }
    if (item.href === "/api/email/sso") return frizeoEmailEnabled;
    if (item.href === "/admin/account-deletions") return accountDeletionsEnabled;
    if (item.href === "/admin/accounting") return accountingEnabled;
    if (item.href === "/admin/billing-refunds") return billingRefundsEnabled;
    if (item.href === "/admin/integrations") return integrationLabEnabled;
    if (item.requiresBarber && !actsAsBarber) return false;
    return true;
  });
}

/** Owner + barber: admin items, with workstation after Programări. */
function interleaveOwnerWithBarberTools(): AdminNavItem[] {
  const out: AdminNavItem[] = [];
  for (const item of OWNER_ADMIN_ITEMS) {
    out.push(item);
    if (item.href === "/admin/bookings") {
      out.push(...BARBER_WORKSTATION_ITEMS);
    }
  }
  return out;
}

/** Mobile bottom bar (4 slots + more). */
export function buildMobileMainItems(options: {
  role: string | null;
  actsAsBarber: boolean;
}): AdminNavItem[] {
  const { role, actsAsBarber } = options;

  if (role === "owner") {
    if (actsAsBarber) {
      return [
        { href: "/admin/dashboard", label: "Dashboard", icon: "🏠" },
        { href: "/admin/services", label: "Servicii", icon: "✂️", requiresBarber: true },
        { href: "/admin/settings", label: "Program", icon: "🗓️", requiresBarber: true },
        { href: "/admin/bookings", label: "Programări", icon: "📋" },
      ];
    }
    return [
      { href: "/admin/dashboard", label: "Dashboard", icon: "🏠" },
      { href: "/admin/bookings", label: "Programări", icon: "📋" },
      { href: "/admin/barbers", label: "Frizeri", icon: "👥" },
      { href: "/admin/salon", label: "Salon", icon: "🏪" },
    ];
  }

  return [
    { href: "/admin/dashboard", label: "Dashboard", icon: "🏠" },
    { href: "/admin/services", label: "Servicii", icon: "✂️", requiresBarber: true },
    { href: "/admin/settings", label: "Program", icon: "🗓️", requiresBarber: true },
    { href: "/admin/bookings", label: "Programări", icon: "📋" },
  ];
}

export function buildMobileMoreItems(options: PremiumNavOptions & {
  role: string | null;
  actsAsBarber: boolean;
  assistantEnabled?: boolean;
  platformAssistantEnabled?: boolean;
  platformTestimonialsEnabled?: boolean;
  platformReviewReportsEnabled?: boolean;
  frizeoEmailEnabled?: boolean;
  accountDeletionsEnabled?: boolean;
  accountingEnabled?: boolean;
  billingRefundsEnabled?: boolean;
  integrationLabEnabled?: boolean;
  marketplaceEnabled?: boolean;
}): AdminNavItem[] {
  const mainHrefs = new Set(
    buildMobileMainItems(options).map((i) => i.href),
  );
  return buildAdminNavItems(options).filter((item) => !mainHrefs.has(item.href));
}

/** True when the signed-in user takes bookings as a barber. */
export function sessionActsAsBarber(session: {
  role: string | null;
  barber: { active?: unknown } | null;
}): boolean {
  if (session.role === "barber") return true;
  return session.barber?.active === true;
}
