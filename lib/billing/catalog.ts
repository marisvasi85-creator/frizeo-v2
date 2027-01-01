import {commercial} from "./commercial";
export const LEGACY_CATALOG = "legacy_v1";
export const CURRENT_CATALOG = "frizeo_3_v1";

export const OFFER = {
  free: { name: "Free", price: 0, seats: commercial.freeSeats, invites: true },
  pro: { name: "Pro", price: commercial.base, seats: 1, invites: false },
  "pro-plus": { name: "Pro+", price: 199, seats: 3, invites: true },
  business: { name: "Business", price: 329, seats: 5, invites: true },
  custom: { name: "Custom", price: null, seats: null, invites: true },
} as const;

export type OfferSlug = keyof typeof OFFER;

export function isOfferSlug(slug: unknown): slug is OfferSlug {
  return typeof slug === "string" && Object.hasOwn(OFFER, slug);
}
